const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const wishlistRoutes = require('../routes/wishlistRoutes');
const { errorHandler } = require('../middleware/errorMiddleware');

jest.mock('../models/User', () => ({
  findById: jest.fn(),
  updateOne: jest.fn()
}));
jest.mock('../models/Product', () => ({
  findById: jest.fn()
}));

const userA = '64b000000000000000000001';
const userB = '64b000000000000000000002';
const productId = '64b000000000000000000010';
const product = {
  _id: productId,
  name: 'Test Product',
  image: '/test-product.jpg',
  price: 100,
  category: 'Test'
};

const app = express();
app.use(express.json());
app.use('/api/wishlist', wishlistRoutes);
app.use(errorHandler);

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);

describe('Wishlist routes', () => {
  let users;
  let products;

  beforeEach(() => {
    process.env.JWT_SECRET = 'wishlist-test-secret';
    users = new Map([
      [userA, { wishlist: [] }],
      [userB, { wishlist: [] }]
    ]);
    products = new Map([[productId, product]]);
    jest.clearAllMocks();

    User.findById.mockImplementation((id) => ({
      select: (selection) => {
        const user = users.get(String(id));
        if (selection === '-password') {
          return Promise.resolve(user ? { _id: id } : null);
        }
        return {
          populate: async () => ({
            wishlist: user
              ? user.wishlist.map((savedId) => products.get(String(savedId))).filter(Boolean)
              : []
          })
        };
      }
    }));

    User.updateOne.mockImplementation((filter, update) => {
      const user = users.get(String(filter._id));
      if (!user) return Promise.resolve({ matchedCount: 0 });

      if (update.$addToSet) {
        const id = String(update.$addToSet.wishlist);
        if (!user.wishlist.includes(id)) user.wishlist.push(id);
      }
      if (update.$pull) {
        const id = String(update.$pull.wishlist);
        user.wishlist = user.wishlist.filter((savedId) => savedId !== id);
      }
      return Promise.resolve({ matchedCount: 1 });
    });

    Product.findById.mockImplementation((id) => Promise.resolve(products.get(String(id)) || null));
  });

  it('rejects unauthenticated wishlist requests', async () => {
    const response = await request(app).get('/api/wishlist');
    expect(response.status).toBe(401);
  });

  it('rejects an invalid JWT', async () => {
    const response = await request(app)
      .get('/api/wishlist')
      .set('Authorization', 'Bearer invalid-token');

    expect(response.status).toBe(401);
  });

  it('lists populated products for the authenticated user', async () => {
    users.get(userA).wishlist.push(productId);
    const response = await request(app)
      .get('/api/wishlist')
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      count: 1,
      wishlist: [expect.objectContaining({ _id: productId, name: product.name })]
    });
  });

  it('returns an empty list for a user with no saved products', async () => {
    const response = await request(app)
      .get('/api/wishlist')
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, count: 0, wishlist: [] });
  });

  it('adds products idempotently and does not change another user wishlist', async () => {
    const response = await request(app)
      .post(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(userA)}`);
    const duplicateResponse = await request(app)
      .post(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(response.status).toBe(200);
    expect(duplicateResponse.body.count).toBe(1);
    expect(users.get(userA).wishlist).toEqual([productId]);
    expect(users.get(userB).wishlist).toEqual([]);
  });

  it('removes products idempotently', async () => {
    const response = await request(app)
      .delete(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(0);
    expect(users.get(userA).wishlist).toEqual([]);
  });

  it('returns clear errors for invalid and nonexistent product IDs', async () => {
    const invalidIdResponse = await request(app)
      .post('/api/wishlist/not-an-object-id')
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    products.delete(productId);
    const missingProductResponse = await request(app)
      .post(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(invalidIdResponse.status).toBe(400);
    expect(missingProductResponse.status).toBe(404);
    expect(users.get(userA).wishlist).toEqual([]);
  });

  it('returns clear errors when removing an invalid or nonexistent product', async () => {
    const invalidIdResponse = await request(app)
      .delete('/api/wishlist/not-an-object-id')
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    products.delete(productId);
    const missingProductResponse = await request(app)
      .delete(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(userA)}`);

    expect(invalidIdResponse.status).toBe(400);
    expect(missingProductResponse.status).toBe(404);
    expect(users.get(userA).wishlist).toEqual([]);
  });
});
