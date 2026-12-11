import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import WishlistButton from '../components/WishlistButton';
import WishlistPage from '../pages/WishlistPage';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../context/WishlistContext', () => ({ useWishlist: vi.fn() }));

const productId = '507f1f77bcf86cd799439012';
const product = {
  _id: productId,
  name: 'Desk lamp',
  image: '/desk-lamp.jpg',
  price: 1499,
  countInStock: 3
};

function renderWithRouter(ui, initialEntries = ['/wishlist']) {
  return render(
    <MemoryRouter
      initialEntries={initialEntries}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      {ui}
    </MemoryRouter>
  );
}

function CurrentPath() {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
}

function createWishlist(overrides = {}) {
  return {
    items: [],
    loading: false,
    error: '',
    cacheWarning: '',
    addToWishlist: vi.fn().mockResolvedValue(undefined),
    removeFromWishlist: vi.fn().mockResolvedValue(undefined),
    refreshWishlist: vi.fn(),
    isSaved: vi.fn().mockReturnValue(false),
    isPending: vi.fn().mockReturnValue(false),
    ...overrides
  };
}

describe('WishlistButton', () => {
  let wishlist;

  beforeEach(() => {
    wishlist = createWishlist();
    useAuth.mockReturnValue({ user: { _id: 'user-1' } });
    useWishlist.mockReturnValue(wishlist);
  });

  it('adds an unsaved product and exposes its accessible state', async () => {
    renderWithRouter(
      <WishlistButton productId={productId} productName={product.name} showLabel />
    );

    const button = screen.getByRole('button', {
      name: `Save ${product.name} to wishlist`
    });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);

    await waitFor(() => {
      expect(wishlist.addToWishlist).toHaveBeenCalledWith(productId);
    });
  });

  it('removes a saved product', async () => {
    wishlist.isSaved.mockReturnValue(true);
    renderWithRouter(<WishlistButton productId={productId} productName={product.name} />);

    const button = screen.getByRole('button', {
      name: `Remove ${product.name} from wishlist`
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);

    await waitFor(() => {
      expect(wishlist.removeFromWishlist).toHaveBeenCalledWith(productId);
    });
  });

  it('disables the control while the product request is pending', () => {
    wishlist.isPending.mockReturnValue(true);
    renderWithRouter(<WishlistButton productId={productId} />);

    expect(screen.getByRole('button', { name: 'Save product to wishlist' })).toBeDisabled();
  });

  it('shows an error when saving fails', async () => {
    wishlist.addToWishlist.mockRejectedValue(new Error('Save failed'));
    renderWithRouter(<WishlistButton productId={productId} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save product to wishlist' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
  });

  it('sends a guest to login', async () => {
    useAuth.mockReturnValue({ user: null });
    renderWithRouter(
      <>
        <WishlistButton productId={productId} />
        <CurrentPath />
      </>,
      ['/product/507f1f77bcf86cd799439012']
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save product to wishlist' }));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
    expect(wishlist.addToWishlist).not.toHaveBeenCalled();
  });
});

describe('WishlistPage', () => {
  let wishlist;

  beforeEach(() => {
    wishlist = createWishlist();
    useWishlist.mockReturnValue(wishlist);
  });

  it('shows a loading status while the initial wishlist request is pending', () => {
    wishlist.loading = true;
    renderWithRouter(<WishlistPage />);

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  it('shows the empty state and continue-shopping link', () => {
    renderWithRouter(<WishlistPage />);

    expect(screen.getByRole('heading', { name: 'Your wishlist is empty' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue shopping' })).toHaveAttribute('href', '/');
  });

  it('renders saved product details and calls remove', async () => {
    wishlist.items = [{ _id: 'entry-1', productId, product }];
    renderWithRouter(<WishlistPage />);

    expect(screen.getByRole('link', { name: product.name })).toHaveAttribute(
      'href',
      `/product/${productId}`
    );
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => {
      expect(wishlist.removeFromWishlist).toHaveBeenCalledWith(productId);
    });
  });

  it('keeps the item visible and displays a removal error on failure', async () => {
    wishlist.items = [{ _id: 'entry-1', productId, product }];
    wishlist.removeFromWishlist.mockRejectedValue(new Error('Removal failed'));
    renderWithRouter(<WishlistPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(await screen.findByText('Removal failed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: product.name })).toBeInTheDocument();
  });

  it('allows retrying a failed wishlist load', () => {
    wishlist.error = 'Could not load wishlist';
    renderWithRouter(<WishlistPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(wishlist.refreshWishlist).toHaveBeenCalledTimes(1);
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
