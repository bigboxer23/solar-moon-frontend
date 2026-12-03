import { useAuthenticator } from '@aws-amplify/ui-react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { useNavigate } from 'react-router';
import { vi } from 'vitest';

import type AlertSection from '../../../../components/common/AlertSection';
import DeleteAccount from '../../../../components/views/profile/DeleteAccount';
import { deleteCustomer } from '../../../../services/services';
import { axiosResponse, mockAuthenticator } from '../../../testUtils';

// Mock dependencies
vi.mock('@aws-amplify/ui-react', () => ({
  useAuthenticator: vi.fn(),
}));

vi.mock('react-router', () => ({
  useNavigate: vi.fn(),
}));

vi.mock('../../../../services/services', () => ({
  deleteCustomer: vi.fn(),
}));

vi.mock('react-icons/tb', () => ({
  TbUserCancel: () => <svg data-testid='user-cancel-icon' />,
}));

// Mock AlertSection component
vi.mock('../../../../components/common/AlertSection', () => {
  const MockAlertSection = function ({
    show,
    setShow,
    onClick,
    buttonTitle,
    title,
  }: ComponentProps<typeof AlertSection>) {
    return show ? (
      <div data-testid='alert-section'>
        <div>{title}</div>
        <button data-testid='confirm-delete-button' onClick={onClick}>
          {buttonTitle}
        </button>
        <button
          data-testid='cancel-delete-button'
          onClick={() => setShow(false)}
        >
          Cancel
        </button>
      </div>
    ) : null;
  };
  return { default: MockAlertSection };
});

describe('DeleteAccount', () => {
  const mockSignOut = vi.fn();
  const mockNavigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAuthenticator).mockReturnValue(
      mockAuthenticator({
        signOut: mockSignOut,
      }),
    );

    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
  });

  test('renders delete account section with title and button', () => {
    render(<DeleteAccount />);

    const titleElements = screen.getAllByText('Delete Account');
    expect(titleElements).toHaveLength(2); // Title and button text
    expect(
      screen.getByRole('button', { name: /delete account/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('user-cancel-icon')).toBeInTheDocument();
  });

  test('shows warning dialog when delete button is clicked', () => {
    render(<DeleteAccount />);

    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    expect(screen.getByTestId('alert-section')).toBeInTheDocument();
    expect(
      screen.getByText(/are you sure you want to delete your account/i),
    ).toBeInTheDocument();
  });

  test('hides warning dialog when cancel is clicked', () => {
    render(<DeleteAccount />);

    // Show the dialog
    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    expect(screen.getByTestId('alert-section')).toBeInTheDocument();

    // Cancel the dialog
    const cancelButton = screen.getByTestId('cancel-delete-button');
    fireEvent.click(cancelButton);

    expect(screen.queryByTestId('alert-section')).not.toBeInTheDocument();
  });

  test('calls deleteCustomer, signOut, and navigate when confirmed', async () => {
    vi.mocked(deleteCustomer).mockResolvedValue(axiosResponse(undefined));

    render(<DeleteAccount />);

    // Show the dialog
    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    // Confirm deletion
    const confirmButton = screen.getByTestId('confirm-delete-button');
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deleteCustomer).toHaveBeenCalledWith();
    });

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('handles deletion error gracefully', async () => {
    const error = new Error('Deletion failed');
    vi.mocked(deleteCustomer).mockRejectedValue(error);

    render(<DeleteAccount />);

    // Show the dialog
    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    // Confirm deletion
    const confirmButton = screen.getByTestId('confirm-delete-button');
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deleteCustomer).toHaveBeenCalledWith();
    });

    // Should stop deleting on error - get the original delete button (first one)
    await waitFor(() => {
      const deleteButtons = screen.getAllByRole('button', {
        name: /delete account/i,
      });
      const [originalDeleteButton] = deleteButtons; // First is the main delete button
      expect(originalDeleteButton).not.toBeDisabled();
    });

    // Should not sign out or navigate on error
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('disables delete button and shows spinner while deleting', async () => {
    vi.mocked(deleteCustomer).mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<DeleteAccount />);

    // Show the dialog
    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    // Confirm deletion
    const confirmButton = screen.getByTestId('confirm-delete-button');
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deleteButton).toBeDisabled();
    });

    // Check that spinner is shown instead of user cancel icon
    expect(screen.queryByTestId('user-cancel-icon')).not.toBeInTheDocument();
  });

  test('applies correct CSS classes and styling', () => {
    const { container } = render(<DeleteAccount />);

    const mainContainer = container.querySelector('.fade-in');
    expect(mainContainer).toHaveClass(
      'fade-in',
      'my-8',
      'w-160',
      'max-w-full',
      'bg-white',
      'p-6',
      'shadow-panel',
      'dark:bg-gray-800',
      'sm:rounded-lg',
      'sm:p-8',
    );
  });

  test('passes correct props to AlertSection', () => {
    render(<DeleteAccount />);

    const deleteButton = screen.getByRole('button', {
      name: /delete account/i,
    });
    fireEvent.click(deleteButton);

    expect(screen.getByTestId('confirm-delete-button')).toHaveTextContent(
      'Delete Account',
    );
    expect(
      screen.getByText(/are you sure you want to delete your account/i),
    ).toBeInTheDocument();
  });
});
