const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');

// @desc    List wishlist items for logged-in user
// @route   GET /api/wishlist
// @access  Private
const getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('wishlist');

  res.json( {
    success: true,
    count: user?.wishlist?.length || 0,
    wishlist: user?.wishlist || []
  });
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
    res.status(404);
    throw new Error('Product not found');
  }
  await User.updateOne(
    { _id: req.user._id },
    { $addToSet: { wishlist: product._id } }
  );

  const user = await User.findById(req.user._id).populate('wishlist');

  res.json( {
    success: true,
    count: user?.wishlist?.length || 0,
    wishlist: user?.wishlist || []
  });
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
    res.status(404);
    throw new Error('Product not found');
  }
  await User.updateOne(
    { _id: req.user._id },
    { $pull: { wishlist: product._id } }
  );

  const user = await User.findById(req.user._id).populate('wishlist');

  res.json({
    success: true,
    count: user?.wishlist?.length || 0,
    wishlist: user?.wishlist || []
  });
});

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
