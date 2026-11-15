import { StudentService } from '../services/student.service.js';

export async function getStudentProfile(req, res, next) {
  try {
    const profile = await StudentService.getProfile(req.user._id);
    res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStudentProfile(req, res, next) {
  try {
    const profile = await StudentService.updateProfile(req.user._id, req.body);
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentDashboard(req, res, next) {
  try {
    const dashboard = await StudentService.getDashboard(req.user);
    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentDocuments(req, res, next) {
  try {
    const { search, department, category, page, limit } = req.query;
    const result = await StudentService.getDocuments({
      search,
      department,
      category,
      page,
      limit,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentDocumentById(req, res, next) {
  try {
    const { id } = req.params;
    const document = await StudentService.getDocumentById(id);
    res.status(200).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentDepartments(req, res, next) {
  try {
    const departments = await StudentService.getDepartments();
    res.status(200).json({
      success: true,
      data: { departments },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleStudentAiQuery(req, res, next) {
  try {
    const { question, departmentId, topK, comprehensive } = req.body;
    const result = await StudentService.queryAi(req.user, {
      question,
      departmentId,
      topK,
      comprehensive,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
