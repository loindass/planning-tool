// pages/_app.js
import '../styles/globals.css';
import '../styles/GlobalTheme.css';
import Head from 'next/head';
import { ToastContainer } from 'react-toastify';

export default function MyApp({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>Shift Planning Tool</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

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
