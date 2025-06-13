// pages/headcount.jsx
import Tabs from '../components/Tabs';
import BackButton from '../components/BackButton';

export default function HeadCountPage() {
  return (
    <>
      <Tabs />
      <div style={{ padding: '1rem' }}>
        {/* Back Button */}
        <BackButton label="← Back to Previous Page" />

        <h2 className="text-xl font-bold text-blue-700 mb-4"></h2>
        <p>This page will display shedules head count with breakdowns and summaries.</p>
        {/* Add your head count logic or data display here */}
      </div>
    </>
  );
}
