import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { httpError } from '../httpError';
import { requirePermission } from '../middleware/requirePermission';
import { recordAudit } from '../audit/record';
import {
  isFilterKind,
  makeCustomKey,
  normalizeLabel,
  normalizeOptions,
  normalizeSortOrder,
  serializeFilterField,
} from '../filters';

export const filtersRouter = Router();

function readLabel(body: Record<string, unknown>): string {
  const label = normalizeLabel(body.label);
  if (!label) {
    throw httpError('Название фильтра обязательно');
  }
  return label;
}

filtersRouter.get('/', async (req, res, next) => {
  try {
    const all = req.query.all === '1' || req.query.all === 'true';
    if (all && !req.user?.permissions.includes('manageUsers')) {
      res.status(403).json({ message: 'Недостаточно прав' });
      return;
    }

    const fields = await prisma.filterField.findMany({
      where: all ? {} : { active: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    res.json({ fields: fields.map(serializeFilterField) });
  } catch (err) {
    next(err);
  }
});

filtersRouter.post('/', requirePermission('manageUsers'), async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const kind = isFilterKind(body.kind) ? body.kind : null;
    if (!kind) {
      throw httpError('Некорректный тип фильтра');
    }

    const options = kind === 'select' ? normalizeOptions(body.options) : [];
    if (kind === 'select' && options.length === 0) {
      throw httpError('Для фильтра-справочника добавьте хотя бы один вариант');
    }

    let sortOrder = normalizeSortOrder(body.sortOrder, -1);
    if (sortOrder < 0) {
      const aggregate = await prisma.filterField.aggregate({ _max: { sortOrder: true } });
      sortOrder = (aggregate._max.sortOrder ?? 0) + 10;
    }

    const field = await prisma.filterField.create({
      data: {
        key: makeCustomKey(),
        label: readLabel(body),
        kind,
        options,
        sortOrder,
        active: body.active !== false,
      },
    });

    const serialized = serializeFilterField(field);
    await recordAudit(req, {
      action: 'filter.create',
      entityType: 'filter',
      entityId: field.id,
      title: field.label,
      details: { field: serialized } as unknown as Prisma.InputJsonValue,
    });

    res.status(201).json({ field: serialized });
  } catch (err) {
    next(err);
  }
});

filtersRouter.patch('/:id', requirePermission('manageUsers'), async (req, res, next) => {
  try {
    const existing = await prisma.filterField.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ message: 'Фильтр не найден' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const data: {
      label?: string;
      kind?: string;
      options?: string[];
      sortOrder?: number;
      active?: boolean;
    } = {};

    if (body.label !== undefined) {
      data.label = readLabel(body);
    }
    if (body.sortOrder !== undefined) {
      data.sortOrder = normalizeSortOrder(body.sortOrder, existing.sortOrder);
    }
    if (body.active !== undefined) {
      data.active = body.active === true;
    }

    if (body.kind !== undefined) {
      if (!isFilterKind(body.kind)) {
        throw httpError('Некорректный тип фильтра');
      }
      if (existing.builtIn && body.kind !== existing.kind) {
        throw httpError('У встроенного фильтра нельзя менять тип');
      }
      if (!existing.builtIn) {
        data.kind = body.kind;
      }
    }

    if (body.options !== undefined) {
      if (existing.builtIn) {
        throw httpError('У встроенного фильтра нельзя менять варианты');
      }
      data.options = normalizeOptions(body.options);
    }

    const nextKind = data.kind ?? existing.kind;
    const nextOptions = data.options ?? existing.options;
    if (!existing.builtIn && nextKind === 'select' && nextOptions.length === 0) {
      throw httpError('Для фильтра-справочника добавьте хотя бы один вариант');
    }

    const field = await prisma.filterField.update({
      where: { id: existing.id },
      data,
    });

    const serialized = serializeFilterField(field);
    await recordAudit(req, {
      action: 'filter.update',
      entityType: 'filter',
      entityId: field.id,
      title: field.label,
      details: { before: serializeFilterField(existing), after: serialized } as unknown as Prisma.InputJsonValue,
    });

    res.json({ field: serialized });
  } catch (err) {
    next(err);
  }
});

filtersRouter.delete('/:id', requirePermission('manageUsers'), async (req, res, next) => {
  try {
    const existing = await prisma.filterField.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ message: 'Фильтр не найден' });
      return;
    }
    if (existing.builtIn) {
      throw httpError('Встроенный фильтр нельзя удалить');
    }

    await prisma.filterField.delete({ where: { id: existing.id } });

    await recordAudit(req, {
      action: 'filter.delete',
      entityType: 'filter',
      entityId: existing.id,
      title: existing.label,
      details: { field: serializeFilterField(existing) } as unknown as Prisma.InputJsonValue,
    });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});