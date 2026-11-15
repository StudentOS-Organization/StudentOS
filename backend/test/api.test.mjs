import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { bootstrapAdmin, seedDepartments } from '../src/config/bootstrap.js';
import { AuthService } from '../src/services/auth.service.js';
import { User } from '../src/models/user.model.js';
import { VectorStoreService } from '../src/services/vectorStore.service.js';
import config from '../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 5099; // Isolated test port
let server;
let baseUrl;
let adminToken = '';

async function startServer() {
  await connectDatabase();
  await bootstrapAdmin();
  await seedDepartments();

  const admin = await User.findOne({ role: 'admin' });
  if (admin) {
    adminToken = AuthService.generateToken(admin);
  }

  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      baseUrl = `http://localhost:${PORT}`;
      resolve();
    });
  });
}

async function stopServer() {
  return new Promise((resolve) => {
    if (server) {
      server.close(async () => {
        await disconnectDatabase();
        resolve();
      });
    } else {
      disconnectDatabase().then(resolve);
    }
  });
}

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
      ...(options.headers || {}),
    },
  });

  const status = response.status;
  let body = null;
  try {
    body = await response.json();
  } catch (e) {
    body = null;
  }

  return { status, body };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log('=====================================================================');
  console.log('   StudentOS Phase 6 Genuine RAG & End-to-End Test Suite             ');
  console.log('=====================================================================\n');

  await startServer();

  try {
    // 1. GET /api/health
    console.log('[Test Group 1] Health Check & AI Telemetry');
    const healthRes = await request('/api/health');
    assert(healthRes.status === 200, 'GET /api/health returns HTTP 200 OK');
    assert(healthRes.body?.status === 'ok', 'Response body contains status: "ok"');
    assert(healthRes.body?.ai?.provider === 'ollama', 'Telemetry reports Ollama provider');
    assert(healthRes.body?.ai?.configuredModel === 'qwen3:4b', 'Configured generative model is qwen3:4b');
    assert(healthRes.body?.ai?.configuredEmbedModel === 'nomic-embed-text', 'Configured embedding model is nomic-embed-text');
    assert(healthRes.body?.ai?.embedModelInstalled === true, 'Embedding model is installed and detected');
    assert(healthRes.body?.ai?.ragReady === true, 'Full RAG pipeline (qwen3:4b + nomic-embed-text) is ready');

    // 2. GET /api/rag/status
    console.log('\n[Test Group 2] RAG Pipeline Diagnostic Status');
    const ragStatus = await request('/api/rag/status');
    assert(ragStatus.status === 200, 'GET /api/rag/status returns HTTP 200 OK');
    assert(ragStatus.body?.status === 'ready', 'RAG pipeline status is "ready"');
    assert(ragStatus.body?.embeddingModel === 'nomic-embed-text', 'Embedding model matches config');
    assert(ragStatus.body?.generativeModel === 'qwen3:4b', 'Generative model matches config');
    assert(typeof ragStatus.body?.vectorStats?.totalVectorChunks === 'number', 'Vector statistics reported');

    // 3. POST /api/documents/upload - Upload Real College Notice PDF & Auto Vector Indexing
    console.log('\n[Test Group 3] Real College Notice PDF Upload & Auto-Vector Indexing');
    const noticePdfPath = path.resolve(__dirname, '../test-assets/College_Notice_Exam_Schedule.pdf');
    assert(fs.existsSync(noticePdfPath), `Found test notice file at ${noticePdfPath}`);

    const pdfBuffer = fs.readFileSync(noticePdfPath);
    const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });

    const formData = new FormData();
    formData.append('file', pdfBlob, 'College_Notice_Exam_Schedule.pdf');
    formData.append('title', 'Fall 2026 End-Semester Examination Schedule Notice');
    formData.append('course', 'MUT 2026');
    formData.append('category', 'College Notice');

    const uploadRes = await fetch(`${baseUrl}/api/documents/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      body: formData,
    });
    const uploadBody = await uploadRes.json();

    assert(uploadRes.status === 201, 'POST /api/documents/upload with real PDF returns HTTP 201 Created');
    assert(uploadBody.success === true, 'Upload returns success: true');
    assert(uploadBody.document?.title === 'Fall 2026 End-Semester Examination Schedule Notice', 'Title preserved');
    assert(uploadBody.document?.course === 'MUT 2026', 'Course code preserved');
    const chunkCount = uploadBody.document?.chunkCount || uploadBody.document?.ragChunksCount;
    assert(chunkCount >= 1, `Prepared overlapping RAG chunks: ${chunkCount}`);

    const uploadedNoticeId = (uploadBody.document?._id || uploadBody.document?.id)?.toString();
    console.log(`    [Uploaded Document ID]: ${uploadedNoticeId}`);
    console.log(`    [Chunks Created]: ${chunkCount}`);

    // 4. Verify Chunks in Persistent Vector Storage
    console.log('\n[Test Group 4] Persistent Vector Store Verification');
    VectorStoreService.load();
    const storedVectors = VectorStoreService.vectors.filter((v) => v.documentId === uploadedNoticeId);
    assert(storedVectors.length >= 1, `Vector store contains ${storedVectors.length} chunks for uploaded document`);
    assert(storedVectors[0].embedding?.length === 768, `Vector embeddings are 768-dimensional float arrays (nomic-embed-text)`);
    assert(storedVectors[0].sourceFilename === 'College_Notice_Exam_Schedule.pdf', 'Source filename metadata preserved in vector store');
    assert(storedVectors[0].course === 'MUT 2026', 'Course code metadata preserved in vector store');

    // 5. Genuine RAG Query 1: Exam Form Submission Deadline
    console.log('\n[Test Group 5] RAG Query 1: Examination Form Submission Deadline');
    console.log('    Asking: "What is the deadline for examination form submission?"');
    const ragQuery1 = await request('/api/rag/query', {
      method: 'POST',
      body: JSON.stringify({
        question: 'What is the deadline for examination form submission?',
        documentId: uploadedNoticeId,
      }),
    });

    assert(ragQuery1.status === 200, 'POST /api/rag/query returns HTTP 200 OK');
    assert(ragQuery1.body?.success === true, 'RAG query succeeded');
    assert(ragQuery1.body?.isGrounded === true, 'Response is marked as grounded');
    assert(Array.isArray(ragQuery1.body?.sources) && ragQuery1.body.sources.length > 0, 'Source citations returned');
    assert(
      ragQuery1.body?.sources[0]?.sourceFilename === 'College_Notice_Exam_Schedule.pdf',
      'Source citation points to College_Notice_Exam_Schedule.pdf'
    );
    assert(ragQuery1.body?.sources[0]?.course === 'MUT 2026', 'Source course is MUT 2026');
    assert(ragQuery1.body?.sources[0]?.similarity > 0.4, `Cosine similarity score: ${(ragQuery1.body.sources[0].similarity * 100).toFixed(1)}%`);

    const answer1 = ragQuery1.body?.answer || '';
    console.log(`    [RAG Grounded Answer]:\n"${answer1.trim()}"`);
    assert(
      answer1.toLowerCase().includes('november 18') || answer1.toLowerCase().includes('nov 18') || answer1.includes('18, 2026'),
      'Grounded answer accurately extracts deadline: November 18, 2026'
    );

    // 6. Genuine RAG Query 2: Candidate Reporting Time Requirement
    console.log('\n[Test Group 6] RAG Query 2: Candidate Reporting Time Requirement');
    console.log('    Asking: "What is the reporting time requirement for candidates prior to exam commencement?"');
    const ragQuery2 = await request('/api/rag/query', {
      method: 'POST',
      body: JSON.stringify({
        question: 'What is the reporting time requirement for candidates prior to exam commencement?',
        documentId: uploadedNoticeId,
      }),
    });

    assert(ragQuery2.status === 200, 'POST /api/rag/query returns HTTP 200 OK');
    assert(ragQuery2.body?.isGrounded === true, 'Response is marked as grounded');
    const answer2 = ragQuery2.body?.answer || '';
    console.log(`    [RAG Grounded Answer]:\n"${answer2.trim()}"`);
    assert(
      answer2.toLowerCase().includes('20 minute') || answer2.includes('20'),
      'Grounded answer accurately extracts reporting protocol: 20 minutes prior'
    );

    // 7. Ungrounded Query Test: Information Not Present in Document (No Hallucination)
    console.log('\n[Test Group 7] Ungrounded Query - Information Unavailable in Document');
    console.log('    Asking: "What is the annual tuition fee for the engineering degree program?"');
    const ungroundedQuery = await request('/api/rag/query', {
      method: 'POST',
      body: JSON.stringify({
        question: 'What is the annual tuition fee for the engineering degree program?',
        documentId: uploadedNoticeId,
        threshold: 0.55, // strict threshold
      }),
    });

    assert(ungroundedQuery.status === 200, 'POST /api/rag/query returns HTTP 200 OK');
    const ungroundedAnswer = ungroundedQuery.body?.answer || '';
    console.log(`    [Ungrounded Fallback Answer]:\n"${ungroundedAnswer.trim()}"`);
    assert(
      ungroundedQuery.body?.isGrounded === false ||
        ungroundedAnswer.toLowerCase().includes('not find') ||
        ungroundedAnswer.toLowerCase().includes('not mentioned') ||
        ungroundedAnswer.toLowerCase().includes('unavailable'),
      'Assistant correctly declines or communicates absence of information without inventing college fees'
    );

    // 8. Multi-turn Chat Endpoint with RAG Grounding
    console.log('\n[Test Group 8] Integrated Chat Endpoint with RAG Grounding (POST /api/chat)');
    const chatRagRes = await request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'Who signed the examination schedule notice as Controller of Examinations or Dean?',
        documentId: uploadedNoticeId,
        useRag: true,
      }),
    });

    assert(chatRagRes.status === 200, 'POST /api/chat returns HTTP 200 OK');
    assert(chatRagRes.body?.mode === 'rag', 'Chat endpoint ran in "rag" mode');
    assert(chatRagRes.body?.message?.sources?.length > 0, 'Sources array present in chat message');
    assert(chatRagRes.body?.message?.isGrounded === true, 'Chat message flagged as grounded');
    const chatAnswer = chatRagRes.body?.message?.text || '';
    console.log(`    [Chat Answer]:\n"${chatAnswer.trim()}"`);
    assert(
      chatAnswer.toLowerCase().includes('rostova') || chatAnswer.toLowerCase().includes('vance') || chatAnswer.toLowerCase().includes('elena'),
      'Answer identifies signatory: Prof. Elena Rostova or Prof. Dr. Raymond Vance'
    );

    // 9. Standard Non-RAG LLM Chat Separation
    console.log('\n[Test Group 9] Standard LLM Chat Separation (Non-RAG)');
    const standardChatRes = await request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'What is 7 * 6? Answer with just the number.',
        useRag: false,
      }),
    });

    assert(standardChatRes.status === 200, 'POST /api/chat non-RAG returns HTTP 200 OK');
    assert(standardChatRes.body?.mode === 'direct_chat', 'Chat endpoint ran in "direct_chat" mode');
    assert(standardChatRes.body?.message?.isGrounded === false, 'Direct chat flagged as non-grounded');
    assert(standardChatRes.body?.message?.sources?.length === 0, 'Zero sources for direct chat');
    console.log(`    [Direct Chat Answer]: "${standardChatRes.body?.message?.text?.trim()}"`);

    // 10. Document Deletion & Vector Cleanup
    console.log('\n[Test Group 10] Document Deletion & Automatic Vector Store Cleanup');
    const deleteRes = await request(`/api/documents/${uploadedNoticeId}`, {
      method: 'DELETE',
    });
    assert(deleteRes.status === 200, 'DELETE /api/documents/:id returns HTTP 200 OK');
    assert(deleteRes.body?.deletedId === uploadedNoticeId, 'Deleted ID matches uploaded notice');

    // Verify vectors removed from vector store
    VectorStoreService.load();
    const remainingVectors = VectorStoreService.vectors.filter((v) => v.documentId === uploadedNoticeId);
    assert(remainingVectors.length === 0, 'All vector chunks for deleted document were removed from vector store');

    console.log('\n=====================================================================');
    console.log(`Test Suite Results: ${passed} Passed, ${failed} Failed`);
    console.log('=====================================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } finally {
    await stopServer();
  }
}

runTestSuite().catch((err) => {
  console.error('Test suite runner crashed:', err);
  process.exit(1);
});
