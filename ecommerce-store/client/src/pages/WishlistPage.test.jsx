import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { AuthProvider } from '../context/AuthContext';
import { WishlistProvider } from '../context/WishlistContext';
import { PrivateRoute } from '../components/RouteGuards';
import WishlistPage from './WishlistPage';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    request: vi.fn()
  }
}));

const product = {
  _id: 'product-1',
  name: 'Test Product',
  image: '/test-product.jpg',
  price: 125,
  category: 'Test',
  rating: 4,
  numReviews: 2,
  countInStock: 5
};

function renderWishlist(initialPath = '/wishlist', authenticated = true) {
  if (authenticated) {
    localStorage.setItem('user', JSON.stringify({ _id: 'user-1', role: 'user' }));
    localStorage.setItem('token', 'token');
  }

  return render(
    <MemoryRouter
      initialEntries={[initialPath]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <WishlistProvider>
          <Routes>
            <Route element={<PrivateRoute />}>
              <Route path="/wishlist" element={<WishlistPage />} />
            </Route>
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </WishlistProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('WishlistPage', () => {
  beforeEach(() => {
    localStorage.clear();
    api.get.mockReset();
    api.request.mockReset();
  });

  it('renders saved products and removes them from the wishlist', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    api.request.mockResolvedValue({ data: { wishlist: [] } });
    renderWishlist();

    expect(await screen.findByText('Test Product')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Test Product from wishlist' }));

    expect(await screen.findByText('Your wishlist is empty')).toBeInTheDocument();
    expect(api.request).toHaveBeenCalledWith({
      method: 'delete',
      url: '/wishlist/product-1'
    });
  });

  it('shows an empty state and continue-shopping link', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    renderWishlist();

    expect(await screen.findByText('Your wishlist is empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue shopping' })).toHaveAttribute('href', '/');
  });

  it('shows a loading state while the wishlist request is pending', async () => {
    let resolveRequest;
    api.get.mockImplementation(() => new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    renderWishlist();

    expect(screen.getByRole('status')).toBeInTheDocument();
    resolveRequest({ data: { wishlist: [] } });
    expect(await screen.findByText('Your wishlist is empty')).toBeInTheDocument();
  });

  it('shows a loading error with a retry action', async () => {
    api.get.mockRejectedValue({
      response: { data: { message: 'Wishlist unavailable' } }
    });
    renderWishlist();

    expect(await screen.findByText('Wishlist unavailable')).toBeInTheDocument();
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Test Product')).toBeInTheDocument());
  });

  it('redirects unauthenticated users to login', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    renderWishlist('/wishlist', false);

    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
