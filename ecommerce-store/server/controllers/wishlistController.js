const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');

const wishlistProductFields = 'name image price category countInStock rating numReviews';

const getPopulatedWishlist = async (userId) => {
  const user = await User.findById(userId)
    .select('wishlist')
    .populate({ path: 'wishlist', select: wishlistProductFields });

  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  return user.wishlist.filter(Boolean);
};

const sendWishlist = async (userId, res) => {
  const wishlist = await getPopulatedWishlist(userId);
  res.json({
    success: true,
    count: wishlist.length,
    wishlist
  });
};

// @desc    List wishlist items for logged-in user
// @route   GET /api/wishlist
// @access  Private
const getWishlist = asyncHandler(async (req, res) => {
  await sendWishlist(req.user._id, res);
});

// @desc    Add product to wishlist (idempotent)
// @route   POST /api/wishlist/:productId
// @access  Private
const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    res.status(400);
    throw new Error('Invalid productId');
  }

  const product = await Product.findById(productId);
  if (!product) {
    const error = new Error('Product not found');
    error.statusCode = 404;
    throw error;
  }
  const result = await User.updateOne(
    { _id: req.user._id },
    { $addToSet: { wishlist: product._id } }
  );

  if (result.matchedCount === 0) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }
  await sendWishlist(req.user._id, res);
});

// @desc    Remove product from wishlist (idempotent)
// @route   DELETE /api/wishlist/:productId
// @access  Private
const removeFromWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    res.status(400);
    throw new Error('Invalid productId');
  }

  const product = await Product.findById(productId);
  if (!product) {
    const error = new Error('Product not found');
    error.statusCode = 404;
    throw error;
  }
  const result = await User.updateOne(
    { _id: req.user._id },
    { $pull: { wishlist: product._id } }
  );

  if (result.matchedCount === 0) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }
  await sendWishlist(req.user._id, res);
});

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
