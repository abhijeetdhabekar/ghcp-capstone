const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  savedAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
});

wishlistSchema.index(
  { user: 1, product: 1 },
  { unique: true, name: 'uniq_wishlist_user_product' }
);
wishlistSchema.index({ product: 1 }, { name: 'wishlist_product' });

module.exports = mongoose.model('Wishlist', wishlistSchema);
