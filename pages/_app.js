// pages/_app.js
import '../styles/globals.css';
import Head from 'next/head';
import { ToastContainer } from 'react-toastify';
// The line below was removed to fix a build error.
// Please add the following line to the top of your 'styles/globals.css' file:
// @import 'react-toastify/dist/ReactToastify.css';

// The two separate components have been merged into one.
// The basic 'App' component has been removed, leaving only the more complete 'MyApp'.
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
            {/* Optional icon */}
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

      {/* This component will render all your pop-up notifications */}
      <ToastContainer
        position="bottom-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </>
  );
}
