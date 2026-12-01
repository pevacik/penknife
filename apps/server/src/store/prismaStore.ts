import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import type {
  CreateCommentPayload,
  CreateImagePayload,
  ListProductsQuery,
  Product,
  ProductEditableFields,
  ProductListResult,
  ProductionCountry,
  UpdateCommentPayload,
  UpdateProductPayload,
} from '../types';

const DEFAULT_TITLE = 'Новая карточка';

const productWithRelations = Prisma.validator<Prisma.ProductDefaultArgs>()({
  include: {
    images: true,
    comments: { include: { images: true } },
  },
});

type ProductWithRelations = Prisma.ProductGetPayload<typeof productWithRelations>;

function sanitizeText(value: string | undefined): string {
  return value ? value.trim() : '';
}

function sanitizeDigits(value: string | undefined): string {
  return value ? value.replace(/\D/g, '') : '';
}

function sanitizePrice(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

function sanitizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function sanitizeCustomFields(value: unknown): Record<string, string | boolean> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }

  const result: Record<string, string | boolean> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const normalizedKey = key.trim();
    if (!normalizedKey || normalizedKey.length > 120) {
      continue;
    }
    if (typeof raw === 'boolean') {
      result[normalizedKey] = raw;
      continue;
    }
    if (typeof raw === 'string') {
      const trimmed = raw.trim().slice(0, 500);
      if (trimmed) {
        result[normalizedKey] = trimmed;
      }
      continue;
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      result[normalizedKey] = String(raw);
    }
  }

  return result;
}
function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

interface LightProduct {
  id: string;
  title: string;
  price: number;
  circulation: string;
  make50: boolean;
  productionCountry: string;
  tags: string[];
  customFields: Prisma.JsonValue | null;
  comments: Array<{ title: string; text: string }>;
}

const COUNTRY_LABEL: Record<ProductionCountry, string> = {
  russia: 'Россия',
  china: 'Китай',
};

function getSearchableText(product: LightProduct): string {
  const commentsText = product.comments
    .map((comment) => `${comment.title} ${comment.text}`)
    .join(' ');
  const tagsText = product.tags.join(' ');
  const customText = Object.values(sanitizeCustomFields(product.customFields)).map(String).join(' ');

  return [
    product.title,
    product.circulation,
    COUNTRY_LABEL[product.productionCountry as ProductionCountry] ?? product.productionCountry,
    tagsText,
    customText,
    commentsText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function matchesCustomFilters(product: LightProduct, filters: ListProductsQuery['customFilters']): boolean {
  if (!filters) {
    return true;
  }

  const customFields = sanitizeCustomFields(product.customFields);

  for (const [key, filter] of Object.entries(filters)) {
    const raw = customFields[key];

    if (filter.kind === 'checkbox') {
      if (filter.value === true && raw !== true) {
        return false;
      }
      continue;
    }

    if (typeof filter.value !== 'string' || !filter.value.trim()) {
      continue;
    }
    if (raw === undefined || raw === null) {
      return false;
    }

    if (filter.kind === 'number') {
      const limit = Number.parseFloat(filter.value);
      const actual = Number.parseFloat(String(raw));
      if (Number.isFinite(limit) && (!Number.isFinite(actual) || actual > limit)) {
        return false;
      }
      continue;
    }

    const needle = filter.value.trim().toLowerCase();
    const values = Array.isArray(raw)
      ? raw.map((value) => String(value).toLowerCase())
      : [String(raw).toLowerCase()];

    if (filter.kind === 'text') {
      if (!values.some((value) => value.includes(needle))) {
        return false;
      }
    } else if (!values.some((value) => value === needle)) {
      return false;
    }
  }

  return true;
}

function matchesFilters(product: LightProduct, query: ListProductsQuery): boolean {
  const search = (query.query ?? '').trim().toLowerCase();
  if (search && !getSearchableText(product).includes(search)) {
    return false;
  }

  if (query.country === 'china' || query.country === 'russia') {
    if (product.productionCountry !== query.country) {
      return false;
    }
  }

  if (!matchesCustomFilters(product, query.customFilters)) {
    return false;
  }

  if (query.make50 === 'yes' && !product.make50) {
    return false;
  }

  const circulationLimit = Number.parseInt(query.circulation ?? '', 10);
  if (!Number.isNaN(circulationLimit)) {
    const circulation = Number.parseInt(product.circulation, 10) || 0;
    if (circulation > circulationLimit) {
      return false;
    }
  }

  const maxBudget = Number.parseInt(query.maxBudget ?? '', 10);
  if (!Number.isNaN(maxBudget)) {
    if (product.price <= 0 || product.price > maxBudget) {
      return false;
    }
  }

  return true;
}

function serializeProduct(product: ProductWithRelations): Product {
  return {
    id: product.id,
    title: product.title,
    price: product.price,
    circulation: product.circulation,
    make50: product.make50,
    productionCountry: product.productionCountry === 'china' ? 'china' : 'russia',
    tags: product.tags,
    customFields: sanitizeCustomFields(product.customFields),
    images: product.images.map((image) => ({ id: image.id, url: image.url })),
    comments: product.comments.map((comment) => ({
      id: comment.id,
      title: comment.title,
      text: comment.text,
      authorId: comment.authorId,
      authorName: comment.authorName,
      updatedById: comment.updatedById,
      updatedByName: comment.updatedByName,
      images: comment.images.map((image) => ({ id: image.id, url: image.url })),
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt ? comment.updatedAt.toISOString() : null,
    })),
    createdById: product.createdById,
    createdByName: product.createdByName,
    updatedById: product.updatedById,
    updatedByName: product.updatedByName,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

async function fetchProduct(id: string): Promise<Product | null> {
  const product = await prisma.product.findUnique({
    ...productWithRelations,
    where: { id },
  });
  return product ? serializeProduct(product) : null;
}

export async function readProducts(query: ListProductsQuery = {}): Promise<ProductListResult> {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const limit = Math.max(1, Math.min(100, Math.floor(query.limit ?? 24)));

  const rows = await prisma.product.findMany({
    select: {
      id: true,
      title: true,
      price: true,
      circulation: true,
      make50: true,
      productionCountry: true,
      tags: true,
      customFields: true,
      comments: { select: { title: true, text: true } },
    },
  });

  const filtered = rows.filter((row) => matchesFilters(row, query));
  const sorted = filtered.sort((a, b) => b.price - a.price);
  const total = sorted.length;
  const pageIds = sorted.slice((page - 1) * limit, page * limit).map((row) => row.id);

  const items = await prisma.product.findMany({
    ...productWithRelations,
    where: { id: { in: pageIds } },
    orderBy: { price: 'desc' },
  });

  return { items: items.map(serializeProduct), total };
}

export async function readAllProducts(): Promise<Product[]> {
  const products = await prisma.product.findMany({
    ...productWithRelations,
    orderBy: { createdAt: 'asc' },
  });
  return products.map(serializeProduct);
}

export async function getProductById(id: string): Promise<Product | null> {
  return fetchProduct(id);
}

export async function createProduct(
  payload: Partial<ProductEditableFields> = {},
  actor?: { id: string; username: string },
): Promise<Product> {
  const product = await prisma.product.create({
    ...productWithRelations,
    data: {
      title: payload.title ? payload.title.trim() : DEFAULT_TITLE,
      price: sanitizePrice(payload.price),
      circulation: sanitizeDigits(payload.circulation),
      make50: payload.make50 === true,
      productionCountry: payload.productionCountry === 'china' ? 'china' : 'russia',
      tags: sanitizeTags(payload.tags),
      customFields: sanitizeCustomFields(payload.customFields),
      createdById: actor?.id ?? null,
      createdByName: actor?.username ?? null,
    },
  });
  return serializeProduct(product);
}

export async function updateProduct(
  id: string,
  patch: UpdateProductPayload,
  actor?: { id: string; username: string },
): Promise<Product | null> {
  const data: Prisma.ProductUpdateInput = {};

  if (patch.title !== undefined) {
    data.title = patch.title.trim() || DEFAULT_TITLE;
  }
  if (patch.price !== undefined) {
    data.price = sanitizePrice(patch.price);
  }
  if (patch.circulation !== undefined) {
    data.circulation = sanitizeDigits(patch.circulation);
  }
  if (patch.make50 !== undefined) {
    data.make50 = patch.make50 === true;
  }
  if (patch.productionCountry === 'china' || patch.productionCountry === 'russia') {
    data.productionCountry = patch.productionCountry;
  }
  if (patch.tags !== undefined) {
    data.tags = sanitizeTags(patch.tags);
  }
  if (patch.customFields !== undefined) {
    data.customFields = sanitizeCustomFields(patch.customFields);
  }
  if (actor) {
    data.updatedById = actor.id;
    data.updatedByName = actor.username;
  }

  if (Object.keys(data).length === 0) {
    return fetchProduct(id);
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data,
      ...productWithRelations,
    });
    return serializeProduct(product);
  } catch (error) {
    if (isNotFound(error)) {
      return null;
    }
    throw error;
  }
}

export async function deleteProduct(id: string): Promise<boolean> {
  try {
    await prisma.product.delete({ where: { id } });
    return true;
  } catch (error) {
    if (isNotFound(error)) {
      return false;
    }
    throw error;
  }
}

export async function addComment(
  id: string,
  payload: CreateCommentPayload,
  author: { id: string; username: string },
): Promise<{ product: Product; commentId: string } | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  const comment = await prisma.comment.create({
    data: {
      title: payload.title.trim(),
      text: sanitizeText(payload.text),
      authorId: author.id,
      authorName: author.username,
      productId: id,
      images: {
        create: (payload.images ?? [])
          .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
          .map((url) => ({ url: url.trim() })),
      },
    },
    select: { id: true },
  });

  const product = await fetchProduct(id);
  return product ? { product, commentId: comment.id } : null;
}

export async function getComment(
  id: string,
  commentId: string,
): Promise<{
  id: string;
  title: string;
  text: string;
  authorId: string | null;
  authorName: string;
} | null> {
  return prisma.comment.findFirst({
    where: { id: commentId, productId: id },
    select: { id: true, title: true, text: true, authorId: true, authorName: true },
  });
}

export async function updateComment(
  id: string,
  commentId: string,
  payload: UpdateCommentPayload,
  actor?: { id: string; username: string },
): Promise<Product | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  const result = await prisma.comment.updateMany({
    where: { id: commentId, productId: id },
    data: {
      title: payload.title.trim(),
      text: sanitizeText(payload.text),
      updatedAt: new Date(),
      updatedById: actor?.id ?? null,
      updatedByName: actor?.username ?? null,
    },
  });

  if (result.count === 0) {
    return null;
  }

  return fetchProduct(id);
}

export async function deleteComment(id: string, commentId: string): Promise<Product | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  await prisma.comment.deleteMany({ where: { id: commentId, productId: id } });

  return fetchProduct(id);
}

export async function addImage(id: string, payload: CreateImagePayload): Promise<Product | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  await prisma.productImage.create({
    data: { url: payload.url.trim(), productId: id },
  });

  return fetchProduct(id);
}

export async function deleteImage(id: string, imageId: string): Promise<Product | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  await prisma.productImage.deleteMany({ where: { id: imageId, productId: id } });

  return fetchProduct(id);
}

export async function deleteCommentImage(
  id: string,
  commentId: string,
  imageId: string,
): Promise<Product | null> {
  const existing = await fetchProduct(id);
  if (!existing) {
    return null;
  }

  await prisma.commentImage.deleteMany({
    where: { id: imageId, commentId, comment: { productId: id } },
  });

  return fetchProduct(id);
}
