const express = require('express');
const mongoose = require('mongoose');
const request = require('supertest');

jest.mock('../middleware/authMiddleware', () => ({
  protect: (req, res, next) => {
    req.user = { _id: '507f1f77bcf86cd799439011' };
    next();
  }
}));

jest.mock('../models/Product', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  updateOne: jest.fn()
}));

jest.mock('../models/Wishlist', () => ({
  create: jest.fn(),
  deleteOne: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn()
}));

const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');
const wishlistRoutes = require('../routes/wishlistRoutes');
const { errorHandler } = require('../middleware/errorMiddleware');

const userId = '507f1f77bcf86cd799439011';
const productId = '507f1f77bcf86cd799439012';
const product = {
  _id: productId,
  name: 'Desk lamp',
  image: '/desk-lamp.jpg',
  price: 1499,
  countInStock: 3
};

const app = express();
app.use(express.json());
app.use('/api/wishlist', wishlistRoutes);
app.use(errorHandler);

function makeQuery(result) {
  const query = {
    lean: jest.fn().mockResolvedValue(result),
    populate: jest.fn().mockResolvedValue(result),
    select: jest.fn(),
    session: jest.fn(),
    sort: jest.fn()
  };
  query.select.mockReturnValue(query);
  query.session.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  return query;
}

describe('Wishlist routes', () => {
  let session;

  beforeEach(() => {
    jest.clearAllMocks();
    session = {
      endSession: jest.fn().mockResolvedValue(undefined),
      withTransaction: jest.fn(async (callback) => callback())
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('GET /api/wishlist returns the authenticated user’s entries with current products', async () => {
    const savedAt = new Date('2026-01-02T03:04:05.000Z');
    Wishlist.find.mockReturnValue(
      makeQuery([{ _id: 'entry-1', user: userId, product: productId, savedAt }])
    );
    Product.find.mockReturnValue(makeQuery([product]));

    const response = await request(app).get('/api/wishlist');

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      {
        _id: 'entry-1',
        productId,
        product,
        savedAt: savedAt.toISOString()
      }
    ]);
    expect(Wishlist.find).toHaveBeenCalledWith({ user: userId });
    expect(Product.find).toHaveBeenCalledWith({ _id: { $in: [productId] } });
  });

  it('POST /api/wishlist creates an entry in a transaction', async () => {
    const savedAt = new Date('2026-02-03T04:05:06.000Z');
    Product.findById.mockReturnValue(makeQuery(product));
    Product.updateOne.mockResolvedValue({ matchedCount: 1 });
    Wishlist.create.mockResolvedValue([
      { _id: 'entry-2', product: productId, savedAt }
    ]);

    const response = await request(app)
      .post('/api/wishlist')
      .send({ productId });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      alreadySaved: false,
      item: { productId, product, savedAt: savedAt.toISOString() }
    });
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(Product.updateOne).toHaveBeenCalledWith(
      { _id: productId },
      { $inc: { wishlistRevision: 1 } },
      { session, timestamps: false }
    );
    expect(Wishlist.create).toHaveBeenCalledWith(
      [{ user: userId, product: productId }],
      { session }
    );
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('POST /api/wishlist treats a duplicate user/product pair as already saved', async () => {
    const savedAt = new Date('2026-02-03T04:05:06.000Z');
    const duplicateError = Object.assign(new Error('duplicate key'), {
      code: 11000,
      keyPattern: { user: 1, product: 1 },
      keyValue: { user: userId, product: productId }
    });
    const existingEntry = {
      _id: 'entry-existing',
      product,
      savedAt
    };
    Product.findById.mockReturnValue(makeQuery(product));
    Product.updateOne.mockResolvedValue({ matchedCount: 1 });
    Wishlist.create.mockRejectedValue(duplicateError);
    Wishlist.findOne.mockReturnValue(makeQuery(existingEntry));

    const response = await request(app)
      .post('/api/wishlist')
      .send({ productId });

    expect(response.status).toBe(200);
    expect(response.body.alreadySaved).toBe(true);
    expect(response.body.item.product).toEqual(product);
    expect(Wishlist.findOne).toHaveBeenCalledWith({ user: userId, product: productId });
  });

  it('POST /api/wishlist rejects an invalid product ID before database access', async () => {
    const response = await request(app)
      .post('/api/wishlist')
      .send({ productId: 'not-an-object-id' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Invalid productId');
    expect(Product.findById).not.toHaveBeenCalled();
    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  it('POST /api/wishlist returns 404 when the product does not exist', async () => {
    Product.findById.mockReturnValue(makeQuery(null));

    const response = await request(app)
      .post('/api/wishlist')
      .send({ productId });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Product not found');
    expect(Wishlist.create).not.toHaveBeenCalled();
  });

  it('DELETE /api/wishlist/:productId removes only the authenticated user’s entry', async () => {
    Wishlist.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const response = await request(app).delete(`/api/wishlist/${productId}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Wishlist.deleteOne).toHaveBeenCalledWith({
      user: userId,
      product: productId
    });
  });
});
