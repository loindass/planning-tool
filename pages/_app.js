// pages/_app.js
import '../styles/globals.css';
import '../styles/GlobalTheme.css';
import Head from 'next/head';
import { ToastContainer } from 'react-toastify';
// import Tabs from '../components/Tabs';

export default function MyApp({ Component, pageProps }) {
  return (
    <>
      <Head>{/* optional title */}</Head>

      {/* Tabs rendered outside app shell to avoid inherited transforms */}
      <div id="globalTabs">
              </div>

      <div id="appContent" className="appShell">
        <main className="appMain">
          <Component {...pageProps} />
        </main>
      </div>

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
