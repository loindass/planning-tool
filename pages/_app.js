// pages/_app.js
import '../styles/globals.css';
import Head from 'next/head';

export default function MyApp({ Component, pageProps }) {
  return (
    <>
      <Head>
        {/* You can add a custom <title> here if you want */}
      </Head>
      <div className="min-h-screen flex flex-col bg-[#F3F4F6]">
        {/* Header */}
        <header className="bg-[#0072CE] text-white p-4 flex items-center justify-between shadow">
          <div className="flex items-center space-x-2">
            {/* Optional icon - you can remove this SVG too if you want */}
            {/* 
            <svg width="32" height="32" fill="currentColor" viewBox="0 0 24 24">
              <path d="Under Construction" />
            </svg> 
            */}
            {/* Title removed */}
          </div>
          {/* Potential Nav or sign in */}
          <nav>
            {/* If you have a sign-in button or user info, put it here */}
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6">
          <Component {...pageProps} />
        </main>

        {/* Footer (Optional) */}
        <footer className="bg-white text-center py-3 text-gray-700 shadow-inner">
          {/* Footer text removed */}
        </footer>
      </div>
    </>
  );
}
