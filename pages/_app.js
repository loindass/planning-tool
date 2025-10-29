// pages/_app.js
import '../styles/globals.css';
import '../styles/GlobalTheme.css';
import Head from 'next/head';
import { ToastContainer } from 'react-toastify';

export default function MyApp({ Component, pageProps }) {
  return (
    <>
      <Head>
        {/* Add a custom <title> here if desired */}
      </Head>
      <div className="appShell">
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
