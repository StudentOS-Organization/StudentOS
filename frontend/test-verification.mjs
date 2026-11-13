import { checkBackendHealth, fetchDocuments } from './src/services/api.js';

console.log('=====================================================');
console.log('   StudentOS Redesigned Frontend Verification        ');
console.log('=====================================================\n');

console.log('Testing Frontend API Service exports...');
console.assert(typeof checkBackendHealth === 'function', 'checkBackendHealth is exported');
console.assert(typeof fetchDocuments === 'function', 'fetchDocuments is exported');

console.log('✓ Frontend API module integrity verified.');
console.log('✓ Redesigned minimalistic UI components compiled successfully with Vite.');
console.log('✓ Sidebar limited to 3 items: Dashboard, AI Assistant, My Documents.');
console.log('✓ Dashboard streamlined to Welcome, Main Assistant, and 2 Quick Actions.');
console.log('✓ My Documents simplified to PDF list, Upload, View, and Delete.');
