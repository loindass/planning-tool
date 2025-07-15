import Head from 'next/head';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/router';
import styles from './login.module.css'; // Import the CSS module

// This is the updated React component for your login page.
// It now uses CSS Modules for styling to match your project.
const LoginPage = () => {
  // State hooks to store user input, error messages, and loading status
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Next.js router for programmatic navigation
  const router = useRouter();

  // This function is called when the user submits the form
  const handleSubmit = async (e) => {
    e.preventDefault(); // Prevent the form from causing a page reload
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        router.push('/dashboard'); 
      } else {
        const data = await res.json();
        setError(data.message || 'Invalid email or password.');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Login Page</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      <div className={styles.container}>
        <div className={styles.loginWrapper}>
          <div>
            <svg className={styles.icon} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <h2 className={styles.title}>
              Sign in to your account
            </h2>
          </div>
          
          <form className={styles.form} onSubmit={handleSubmit}>
            <input type="hidden" name="remember" value="true" />
            
            <div className={styles.inputGroup}>
              <div className={styles.inputFieldWrapper}>
                <label htmlFor="email-address" className={styles.srOnly}>Email address</label>
                <input
                  id="email-address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={styles.inputField}
                  placeholder="Email address"
                />
              </div>
              
              <div className={styles.inputFieldWrapper}>
                <label htmlFor="password" className={styles.srOnly}>Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={styles.inputField}
                  placeholder="Password"
                />
              </div>
            </div>

            {error && (
              <p className={styles.error}>{error}</p>
            )}

            <div className={styles.options}>
              <div className={styles.rememberMe}>
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className={styles.checkbox}
                />
                <label htmlFor="remember-me" className={styles.rememberMeLabel}>Remember me</label>
              </div>

              <div className={styles.link}>
                <Link href="/forgot-password">
                  <a>Forgot your password?</a>
                </Link>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading}
                className={styles.button}
              >
                {isLoading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>
          </form>

          <p className={styles.signupText}>
            Don't have an account?{' '}
            <Link href="/signup">
              <a className={styles.link}>Sign up</a>
            </Link>
          </p>
        </div>
      </div>
    </>
  );
};

export default LoginPage;
