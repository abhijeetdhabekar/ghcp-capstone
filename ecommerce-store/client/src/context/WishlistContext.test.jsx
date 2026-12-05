import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { AuthProvider, useAuth } from './AuthContext';
import { useWishlist, WishlistProvider } from './WishlistContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    request: vi.fn()
  }
}));

const product = {
  _id: 'product-1',
  name: 'Test Product'
};

function WishlistHarness() {
  const { logout } = useAuth();
  const { itemsCount, loading, error, addToWishlist, isInWishlist } = useWishlist();

  return (
    <div>
      <span>Count: {itemsCount}</span>
      <span>{loading ? 'Loading wishlist' : 'Wishlist ready'}</span>
      <span>{isInWishlist(product._id) ? 'Product saved' : 'Product not saved'}</span>
      {error && <div role="alert">{error}</div>}
      <button type="button" onClick={() => addToWishlist(product._id)}>Add product</button>
      <button type="button" onClick={logout}>Log out</button>
    </div>
  );
}

function renderContext() {
  localStorage.setItem('user', JSON.stringify({ _id: 'user-1', role: 'user' }));
  localStorage.setItem('token', 'token');
  return render(
    <AuthProvider>
      <WishlistProvider>
        <WishlistHarness />
      </WishlistProvider>
    </AuthProvider>
  );
}

describe('WishlistContext', () => {
  beforeEach(() => {
    localStorage.clear();
    api.get.mockReset();
    api.post.mockReset();
    api.request.mockReset();
  });

  it('clears account wishlist state on logout', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    renderContext();

    expect(await screen.findByText('Count: 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    await waitFor(() => expect(screen.getByText('Count: 0')).toBeInTheDocument());
    expect(screen.getByText('Product not saved')).toBeInTheDocument();
  });

  it('keeps the existing items and reports a mutation failure', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    api.request.mockRejectedValue({
      response: { data: { message: 'Wishlist update rejected' } }
    });
    renderContext();

    expect(await screen.findByText('Count: 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add product' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Wishlist update rejected');
    expect(screen.getByText('Count: 1')).toBeInTheDocument();
  });

  it('does not expose the previous account wishlist during an account switch', async () => {
    const observations = [];
    function AccountSwitchHarness() {
      const { user, login } = useAuth();
      const { isInWishlist } = useWishlist();
      observations.push({
        userId: user?._id,
        hasPreviousAccountItem: isInWishlist(product._id)
      });

      return (
        <button type="button" onClick={() => login('user-b@example.com', 'password')}>
          Switch account
        </button>
      );
    }

    let resolveSecondWishlist;
    api.get
      .mockResolvedValueOnce({ data: { wishlist: [product] } })
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveSecondWishlist = resolve;
      }));
    api.post.mockResolvedValue({
      data: { user: { _id: 'user-2', role: 'user' }, token: 'user-b-token' }
    });
    localStorage.setItem('user', JSON.stringify({ _id: 'user-1', role: 'user' }));
    localStorage.setItem('token', 'user-a-token');

    render(
      <AuthProvider>
        <WishlistProvider>
          <AccountSwitchHarness />
        </WishlistProvider>
      </AuthProvider>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(observations).toContainEqual({
      userId: 'user-1',
      hasPreviousAccountItem: true
    }));

    fireEvent.click(screen.getByRole('button', { name: 'Switch account' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));

    expect(observations).not.toContainEqual({
      userId: 'user-2',
      hasPreviousAccountItem: true
    });
    resolveSecondWishlist({ data: { wishlist: [] } });
  });
});
