import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Loader2, LogIn } from 'lucide-react';
import { useAcceptWorkspaceInvite } from '../../hooks/useApi';
import { useAuthStore } from '../../store/authStore';

export default function InviteAccept() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, loading, initialized } = useAuthStore();
  const loadWorkspaces = useAuthStore((s) => s.loadWorkspaces);
  const { mutate, isPending } = useAcceptWorkspaceInvite();

  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const attemptedRef = useRef(false);

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      return;
    }

    if (!initialized || loading) return;

    if (!user) {
      localStorage.setItem('pendingInviteToken', token);
      setStatus('auth');
      return;
    }

    if (attemptedRef.current) return;
    attemptedRef.current = true;
    setStatus('accepting');

    mutate(token, {
      onSuccess: async () => {
        localStorage.removeItem('pendingInviteToken');
        await loadWorkspaces();
        setStatus('success');
        navigate('/dashboard', { replace: true });
      },
      onError: (err) => {
        setStatus('error');
        setErrorMessage(err.response?.data?.error || 'Failed to accept invite.');
      },
    });
  }, [token, initialized, loading, user, mutate, loadWorkspaces, navigate]);

  const renderBody = () => {
    if (status === 'auth') {
      return (
        <>
          <div className="flex items-center gap-2 text-text-primary">
            <LogIn size={18} />
            <h1 className="text-[18px] font-bold">Sign in to accept the invite</h1>
          </div>
          <p className="text-[12.5px] text-text-muted font-medium">
            This invite requires an account. Sign in or create one, then we will complete your join request.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="px-4 py-2 bg-text-primary text-shell text-[12px] font-bold rounded-lg"
            >
              Go to Login
            </Link>
            <Link
              to="/signup"
              className="px-4 py-2 border border-border text-[12px] font-bold rounded-lg text-text-primary"
            >
              Create Account
            </Link>
          </div>
        </>
      );
    }

    if (status === 'invalid') {
      return (
        <>
          <div className="flex items-center gap-2 text-accent-red-text">
            <AlertTriangle size={18} />
            <h1 className="text-[18px] font-bold">Invalid invite link</h1>
          </div>
          <p className="text-[12.5px] text-text-muted font-medium">
            The invite link is missing or malformed. Request a new invite from your workspace admin.
          </p>
        </>
      );
    }

    if (status === 'error') {
      return (
        <>
          <div className="flex items-center gap-2 text-accent-red-text">
            <AlertTriangle size={18} />
            <h1 className="text-[18px] font-bold">Invite could not be accepted</h1>
          </div>
          <p className="text-[12.5px] text-text-muted font-medium">
            {errorMessage || 'The link may be expired or already used.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="px-4 py-2 bg-text-primary text-shell text-[12px] font-bold rounded-lg"
            >
              Try Login Again
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 border border-border text-[12px] font-bold rounded-lg text-text-primary"
            >
              Go to Dashboard
            </Link>
          </div>
        </>
      );
    }

    if (status === 'success') {
      return (
        <>
          <div className="flex items-center gap-2 text-accent-green-text">
            <CheckCircle2 size={18} />
            <h1 className="text-[18px] font-bold">Invite accepted</h1>
          </div>
          <p className="text-[12.5px] text-text-muted font-medium">
            Redirecting you to the dashboard.
          </p>
        </>
      );
    }

    return (
      <>
        <div className="flex items-center gap-2 text-text-primary">
          <Loader2 size={18} className="animate-spin" />
          <h1 className="text-[18px] font-bold">Accepting invite</h1>
        </div>
        <p className="text-[12.5px] text-text-muted font-medium">
          Please wait while we verify your invite.
        </p>
      </>
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-shell px-6">
      <div className="w-full max-w-[420px] rounded-2xl border border-border bg-white p-6 shadow-sm space-y-4">
        {renderBody()}
        {(isPending || status === 'accepting') && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-main/40">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-text-primary" />
          </div>
        )}
      </div>
    </div>
  );
}
