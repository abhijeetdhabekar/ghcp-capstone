const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');

const productFields = 'name image price countInStock';

const toWishlistItem = (entry) => ({
  _id: entry._id,
  productId: entry.productId || entry.product?._id || entry.product,
  product: entry.product,
  savedAt: entry.savedAt
});

const isWishlistDuplicate = (error, userId, productId) => {
  const keyPattern = error.keyPattern || {};
  const keyValue = error.keyValue || {};

  return (
    error.code === 11000 &&
    Object.keys(keyPattern).length === 2 &&
    keyPattern.user === 1 &&
    keyPattern.product === 1 &&
    String(keyValue.user) === String(userId) &&
    String(keyValue.product) === String(productId)
  );
};

const validateProductId = (productId, res) => {
  if (typeof productId !== 'string' || !mongoose.isObjectIdOrHexString(productId)) {
    res.status(400);
    throw new Error('Invalid productId');
  }
};

const getWishlist = asyncHandler(async (req, res, next) => {
  try {
    const entries = await Wishlist.find({ user: req.user._id })
      .sort({ savedAt: -1 })
      .lean();

    if (entries.length === 0) {
      return res.json({ success: true, items: [] });
    }

    const productIds = entries.map((entry) => entry.product);
    const products = await Product.find({ _id: { $in: productIds } })
      .select(productFields)
      .lean();
    const productsById = new Map(products.map((product) => [product._id.toString(), product]));

    const items = entries.map((entry) =>
      toWishlistItem({
        ...entry,
        productId: entry.product,
        product: productsById.get(entry.product.toString()) || null
      })
    );

    return res.json({ success: true, items });
  } catch (error) {
    return next(error);
  }
});

const addToWishlist = asyncHandler(async (req, res, next) => {
  try {
    const productId = req.body?.productId;
    validateProductId(productId, res);

    const userId = req.user._id;
    const filter = { user: userId, product: productId };
    let entry;
    let alreadySaved = false;
    let productNotFound = false;
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        productNotFound = false;
        entry = null;

        const product = await Product.findById(productId)
          .select(productFields)
          .session(session)
          .lean();
        if (!product) {
          productNotFound = true;
          return;
        }

        const productWrite = await Product.updateOne(
          { _id: product._id },
          { $inc: { wishlistRevision: 1 } },
          { session, timestamps: false }
        );
        if (productWrite.matchedCount !== 1) {
          productNotFound = true;
          return;
        }

        const [createdEntry] = await Wishlist.create(
          [{ user: userId, product: product._id }],
          { session }
        );
        entry = toWishlistItem({
          _id: createdEntry._id,
          productId: createdEntry.product,
          product,
          savedAt: createdEntry.savedAt
        });
      });
    } catch (error) {
      if (!isWishlistDuplicate(error, userId, productId)) {
        throw error;
      }

      entry = await Wishlist.findOne(filter).populate({
        path: 'product',
        select: productFields
      });
      if (!entry) {
        throw error;
      }
      entry = toWishlistItem(entry);
      alreadySaved = true;
    } finally {
      await session.endSession();
    }

    if (productNotFound) {
      res.status(404);
      throw new Error('Product not found');
    }

    return res
      .status(alreadySaved ? 200 : 201)
      .json({ success: true, item: entry, alreadySaved });
  } catch (error) {
    return next(error);
  }
});

const removeFromWishlist = asyncHandler(async (req, res, next) => {
  try {
    const { productId } = req.params;
    validateProductId(productId, res);

    await Wishlist.deleteOne({
      user: req.user._id,
      product: productId
    });

    return res.json({ success: true, message: 'Wishlist item removed' });
  } catch (error) {
    return next(error);
  }
});

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
