import { Router } from 'express';
import { AssessmentProfileSchema, MEDICAL_DISCLAIMER } from '@evalyzer/shared';
import { prisma, parseJsonArray } from '../lib/prisma.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { generatePersonalizedRoutine } from '../services/recommendationEngine.js';

export const recommendationsRouter = Router();

recommendationsRouter.post('/', optionalAuth, async (req, res) => {
  const parsed = AssessmentProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid profile data',
      issues: parsed.error.issues,
    });
    return;
  }

  const result = await generatePersonalizedRoutine({
    profile: parsed.data,
    userId: req.user?.userId,
  });

  res.json(result);
});

recommendationsRouter.get('/my-routines', requireAuth, async (req, res) => {
  const routines = await prisma.routine.findMany({
    where: { userId: req.user!.userId },
    include: {
      skinProfile: true,
      items: {
        include: { product: true },
        orderBy: { stepOrder: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(
    routines.map((r) => ({
      ...r,
      skinProfile: {
        ...r.skinProfile,
        skinConcerns: parseJsonArray(r.skinProfile.skinConcerns),
        hairConcerns: parseJsonArray(r.skinProfile.hairConcerns),
        goals: parseJsonArray(r.skinProfile.goals),
      },
      disclaimer: MEDICAL_DISCLAIMER,
    }))
  );
});

recommendationsRouter.post('/:id/save', requireAuth, async (req, res) => {
  const routine = await prisma.routine.findUnique({ where: { id: req.params.id } });
  if (!routine) {
    res.status(404).json({ error: 'Routine not found' });
    return;
  }

  if (routine.userId && routine.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: you do not own this routine' });
    return;
  }

  const updated = await prisma.routine.update({
    where: { id: routine.id },
    data: {
      userId: req.user!.userId,
      isSaved: true,
    },
  });

  res.json({ message: 'Routine saved to your profile', routine: updated });
});

recommendationsRouter.get('/:id', optionalAuth, async (req, res) => {
  const routine = await prisma.routine.findUnique({
    where: { id: req.params.id },
    include: {
      skinProfile: true,
      items: {
        include: { product: true },
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  if (!routine) {
    res.status(404).json({ error: 'Routine not found' });
    return;
  }

  if (routine.userId) {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required to access this routine' });
      return;
    }
    const isOwner = req.user.userId === routine.userId;
    const isAdmin = req.user.role === 'ADMIN';
    const isBranchStaff =
      ['PHARMACIST', 'PHARMACY_ADMIN'].includes(req.user.role) &&
      Boolean(routine.pharmacyId && req.user.pharmacyId === routine.pharmacyId);

    if (!isOwner && !isAdmin && !isBranchStaff) {
      res.status(403).json({ error: 'Forbidden: you do not have access to this routine' });
      return;
    }
  }

  res.json({
    ...routine,
    disclaimer: MEDICAL_DISCLAIMER,
  });
});
