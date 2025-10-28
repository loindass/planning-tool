// components/BackButton.jsx
import { useRouter } from 'next/router';
import { createBackNavigationHandler } from '../utils/navigation';

export default function BackButton({ label = '← Back' }) {
  const router = useRouter();
  const handleBack = createBackNavigationHandler(router);

  return (
    <button
      onClick={handleBack}
      className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded"
    >
      {label}
    </button>
  );
}
