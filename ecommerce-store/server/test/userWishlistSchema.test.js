const User = require('../models/User');

describe('User wishlist schema', () => {
  it('defaults wishlist to an empty array of Product references', () => {
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password'
    });

    expect(user.wishlist).toEqual([]);
    expect(User.schema.path('wishlist').caster.options.ref).toBe('Product');
  });
});
