import { StaffService } from '../services/staff.service.js';

export async function getStaffProfile(req, res, next) {
  try {
    const profile = await StaffService.getProfile(req.user._id);
    res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStaffProfile(req, res, next) {
  try {
    const profile = await StaffService.updateProfile(req.user._id, req.body);
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStaffDepartment(req, res, next) {
  try {
    const departmentId = req.user.department?._id || req.user.department;
    const data = await StaffService.getDepartmentDetails(departmentId);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStaffDashboard(req, res, next) {
  try {
    const dashboard = await StaffService.getDashboard(req.user);
    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStaffDocuments(req, res, next) {
  try {
    const departmentId = req.user.department?._id || req.user.department;
    const { search, category, visibility, page, limit } = req.query;
    const result = await StaffService.getDepartmentDocuments(departmentId, {
      search,
      category,
      visibility,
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

export async function uploadStaffDocument(req, res, next) {
  try {
    const document = await StaffService.uploadDepartmentDocument({
      staffUser: req.user,
      file: req.file,
      body: req.body,
      clientIp: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.status(201).json({
      success: true,
      message: 'Document uploaded and indexed successfully for your department.',
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStaffDocumentById(req, res, next) {
  try {
    const { id } = req.params;
    const document = await StaffService.getDocumentById(id, req.user);
    res.status(200).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStaffDocument(req, res, next) {
  try {
    const { id } = req.params;
    const document = await StaffService.updateDocument(
      id,
      req.user,
      req.body,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Document updated successfully.',
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteStaffDocument(req, res, next) {
  try {
    const { id } = req.params;
    const result = await StaffService.deleteDocument(
      id,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
