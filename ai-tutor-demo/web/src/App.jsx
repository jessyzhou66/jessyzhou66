import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './state/AuthContext.jsx';
import { ConsentDialog } from './components.jsx';
import LoginPage from './pages/Login.jsx';
import StudentApp from './pages/StudentApp.jsx';
import ParentApp from './pages/ParentApp.jsx';

function Loading() {
  return <div className="centered muted">正在加载…</div>;
}

function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={user.role === 'parent' ? '/parent' : '/student'} replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <>
      <ConsentDialog />
      <Routes>
      <Route
        path="/login"
        element={loading ? <Loading /> : user ? <Navigate to={user.role === 'parent' ? '/parent' : '/student'} replace /> : <LoginPage />}
      />
      <Route
        path="/student"
        element={
          <RequireRole role="student">
            <StudentApp />
          </RequireRole>
        }
      />
      <Route
        path="/parent"
        element={
          <RequireRole role="parent">
            <ParentApp />
          </RequireRole>
        }
      />
      <Route path="*" element={<Navigate to={user ? (user.role === 'parent' ? '/parent' : '/student') : '/login'} replace />} />
      </Routes>
    </>
  );
}
