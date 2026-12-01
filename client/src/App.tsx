import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { Background7D } from './components/common/Background7D.tsx';
import { Landing } from './pages/Landing.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Editor } from './pages/Editor.tsx';
import { Reader } from './pages/Reader.tsx';
import { Settings } from './pages/Settings.tsx';
import { Auth } from './pages/Auth.tsx';
import { useThemeStore } from './store/useThemeStore.ts';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const isEditorOrReader = location.pathname.startsWith('/editor') || location.pathname.startsWith('/reader');

  return (
    <div className="min-h-screen flex flex-col relative bg-rose-50 text-slate-900 dark:bg-dark-bg dark:text-rose-50 transition-colors duration-200">
      {!isEditorOrReader && <Background7D />}
      {!isEditorOrReader && <Navbar />}
      <main className="flex-1 relative z-10">{children}</main>
      {!isEditorOrReader && <Footer />}
    </div>
  );
};

export default function App() {
  const { isDark } = useThemeStore();

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Dashboard />} />
          <Route path="/editor/:projectId" element={<Editor />} />
          <Route path="/reader/:projectId" element={<Reader />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/login" element={<Auth isRegister={false} />} />
          <Route path="/register" element={<Auth isRegister={true} />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
