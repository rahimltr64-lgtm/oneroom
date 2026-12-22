import { AuthGate } from './components/AuthGate';
import { ChatRoom } from './components/ChatRoom';
import { AuthProvider, useAuth } from './contexts/AuthContext';

function AppShell() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Connecting to OneRoom...
      </div>
    );
  }

  return user ? <ChatRoom /> : <AuthGate />;
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
