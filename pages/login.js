import Head from 'next/head';

// This is the React component for your login page.
// Save this file as 'login.js' inside your 'pages' directory.
// You can then access it by navigating to your-app-url/login

const LoginPage = () => {
  return (
    <>
      {/* The Head component from Next.js allows you to add elements to the <head> of the page */}
      <Head>
        <title>Login Page</title>
        {/* The meta viewport tag is automatically handled by Next.js, but it's good practice to be aware of it */}
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        {/* Note: Tailwind CSS is usually configured globally in a Next.js project (in globals.css),
            so the CDN link is not needed here. Make sure Tailwind is set up in your project. */}
      </Head>

      <div className="bg-gray-100 min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          
          {/* Header section with logo and title */}
          <div>
            {/* You can replace this SVG with your own logo component or an Image component from Next.js */}
            <svg className="mx-auto h-12 w-auto text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
              Sign in to your account
            </h2>
          </div>
          
          {/* Login Form */}
          {/* In a real app, you would add an onSubmit handler here */}
          <form className="mt-8 space-y-6 bg-white p-8 shadow-lg rounded-lg" action="#" method="POST">
            <input type="hidden" name="remember" value="true" />
            
            <div className="rounded-md -space-y-px">
              {/* Email Address Input */}
              <div className="mb-4">
                <label htmlFor="email-address" className="sr-only">Email address</label>
                <input
                  id="email-address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="relative block w-full appearance-none rounded-md border border-gray-300 px-3 py-3 text-gray-900 placeholder-gray-500 focus:z-10 focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 sm:text-sm"
                  placeholder="Email address"
                />
              </div>
              
              {/* Password Input */}
              <div>
                <label htmlFor="password" className="sr-only">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="relative block w-full appearance-none rounded-md border border-gray-300 px-3 py-3 text-gray-900 placeholder-gray-500 focus:z-10 focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 sm:text-sm"
                  placeholder="Password"
                />
              </div>
            </div>

            {/* Remember Me and Forgot Password */}
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">Remember me</label>
              </div>

              <div className="text-sm">
                {/* In Next.js, use the Link component for internal navigation */}
                <a href="#" className="font-medium text-indigo-600 hover:text-indigo-500">
                  Forgot your password?
                </a>
              </div>
            </div>

            {/* Sign In Button */}
            <div>
              <button
                type="submit"
                className="group relative flex w-full justify-center rounded-md border border-transparent bg-indigo-600 py-3 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                Sign in
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <p className="mt-2 text-center text-sm text-gray-600">
            Don't have an account?
            {/* In Next.js, you would use <Link href="/signup"><a>Sign up</a></Link> here */}
            <a href="#" className="font-medium text-indigo-600 hover:text-indigo-500">
              Sign up
            </a>
          </p>
        </div>
      </div>
    </>
  );
};

export default LoginPage;
