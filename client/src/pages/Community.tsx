import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../AuthContext';
import type { LeaderboardEntry } from '../types/cleanmap';

type Lang = 'en' | 'hi';

interface GuideItem {
  bin: string;
  colorClass: string;
  title: string;
  examples: string;
  tip: string;
}

const GUIDE_CONTENT: Record<Lang, { heading: string; sub: string; items: GuideItem[] }> = {
  en: {
    heading: 'Waste Segregation Guide',
    sub: 'Separate waste at the source to improve recycling rates and keep neighborhoods clean.',
    items: [
      {
        bin: 'Green Bin — Wet Waste',
        colorClass: 'border-green-500 bg-green-50',
        title: 'Biodegradable & Kitchen Waste',
        examples: 'Vegetable peels, cooked food leftovers, coffee grounds, tea leaves, garden trimmings.',
        tip: 'Drain excess liquid before disposal; suitable for home or community composting.',
      },
      {
        bin: 'Blue Bin — Dry Waste',
        colorClass: 'border-blue-500 bg-blue-50',
        title: 'Clean Recyclables',
        examples: 'Clean plastic bottles, cardboard, newspapers, glass jars, metal cans.',
        tip: 'Rinse food residue so recyclable paper and plastics stay uncontaminated.',
      },
      {
        bin: 'Red Bin — Domestic Hazardous',
        colorClass: 'border-red-500 bg-red-50',
        title: 'Sanitary & Hazardous Items',
        examples: 'Expired medicines, paint tins, batteries, broken thermometers, sanitary waste.',
        tip: 'Wrap sharply edged or leaking items carefully and hand over to authorized collection vans.',
      },
      {
        bin: 'E-Waste Drop-Off',
        colorClass: 'border-amber-500 bg-amber-50',
        title: 'Electronics & Cables',
        examples: 'Old phones, chargers, circuit boards, LED bulbs, power banks.',
        tip: 'Never mix e-waste into regular bins; use certified e-waste collection centers.',
      },
    ],
  },
  hi: {
    heading: 'कचरा पृथक्करण मार्गदर्शिका',
    sub: 'रीसाइक्लिंग बढ़ाने और मोहल्ले को साफ रखने के लिए कचरे को घर पर ही अलग करें।',
    items: [
      {
        bin: 'हरा डिब्बा — गीला कचरा',
        colorClass: 'border-green-500 bg-green-50',
        title: 'जैविक और रसोई का कचरा',
        examples: 'सब्ज़ियों के छिलके, बचा हुआ खाना, चाय की पत्ती, कॉफ़ी, बगीचे की पत्तियां।',
        tip: 'अतिरिक्त पानी निकाल दें; यह खाद (कंपोस्ट) बनाने के लिए उपयुक्त है।',
      },
      {
        bin: 'नीला डिब्बा — सूखा कचरा',
        colorClass: 'border-blue-500 bg-blue-50',
        title: 'रीसायकल होने वाला कचरा',
        examples: 'साफ प्लास्टिक बोतलें, गत्ता, अखबार, कांच के जार, धातु के डिब्बे।',
        tip: 'कागज़ और प्लास्टिक को खराब होने से बचाने के लिए हल्का धोकर सुखा दें।',
      },
      {
        bin: 'लाल डिब्बा — घरेलू खतरनाक कचरा',
        colorClass: 'border-red-500 bg-red-50',
        title: 'खतरनाक और सेनेटरी सामग्री',
        examples: 'खराब दवाइयां, पेंट के डिब्बे, बैटरी, टूटे थर्मामीटर, सेनेटरी कचरा।',
        tip: 'नुकीली या लीक होने वाली चीज़ों को सुरक्षित लपेटकर अधिकृत संग्रह वाहन को ही दें।',
      },
      {
        bin: 'ई-वेस्ट संग्रह केंद्र',
        colorClass: 'border-amber-500 bg-amber-50',
        title: 'इलेक्ट्रॉनिक सामान और केबल',
        examples: 'पुराने फोन, चार्जर, सर्किट बोर्ड, एलईडी बल्ब, पावर बैंक।',
        tip: 'ई-कचरा सामान्य डिब्बे में न डालें; अधिकृत ई-वेस्ट सेंटर पर जमा करें।',
      },
    ],
  },
};

const Community: React.FC = () => {
  const { token } = useAuth();
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [lang, setLang] = useState<Lang>('en');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!token) {
      setLeaders([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .getLeaderboard(token)
      .then((res) => {
        if (!cancelled) setLeaders(res.data || []);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const guide = GUIDE_CONTENT[lang];

  return (
    <div className="max-w-6xl mx-auto px-4 space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Community Hub & Leaderboard</h1>
          <p className="text-sm text-gray-600">
            Top Eco Points contributors and bilingual waste segregation guidance.
          </p>
        </div>

        <div className="inline-flex rounded border overflow-hidden text-sm">
          <button
            type="button"
            onClick={() => setLang('en')}
            className={lang === 'en' ? 'px-3 py-1.5 bg-green-600 text-white' : 'px-3 py-1.5 bg-white text-gray-700'}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            className={lang === 'hi' ? 'px-3 py-1.5 bg-green-600 text-white' : 'px-3 py-1.5 bg-white text-gray-700'}
          >
            हिन्दी
          </button>
        </div>
      </div>

      {/* Leaderboard */}
      <section className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-bold mb-4">Top Eco Points Contributors</h2>
        {!token && (
          <p className="text-sm text-gray-600">
            <Link to="/login" className="text-blue-600 hover:underline">Log in</Link> to view the live leaderboard.
          </p>
        )}
        {token && loading && <p className="text-sm text-gray-500">Loading leaderboard...</p>}
        {token && error && <div className="p-3 bg-red-100 text-red-700 rounded text-sm">{error}</div>}
        {token && !loading && !error && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b text-gray-600">
                  <th className="py-2 pr-4">Rank</th>
                  <th className="py-2 pr-4">Contributor</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4 text-right">Eco Points</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((entry, idx) => (
                  <tr key={entry._id} className="border-b last:border-0">
                    <td className="py-2.5 pr-4 font-semibold">#{idx + 1}</td>
                    <td className="py-2.5 pr-4">{entry.name}</td>
                    <td className="py-2.5 pr-4 capitalize text-gray-600">{entry.role}</td>
                    <td className="py-2.5 pr-4 text-right font-semibold text-green-700">
                      {entry.ecoPoints || 0}
                    </td>
                  </tr>
                ))}
                {leaders.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-4 text-gray-500">
                      No contributors yet. Submit a report to earn Eco Points.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bilingual Awareness Guide */}
      <section className="bg-white rounded-lg shadow-md p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold">{guide.heading}</h2>
          <p className="text-sm text-gray-600">{guide.sub}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guide.items.map((item) => (
            <div key={item.bin} className={'border-l-4 rounded p-4 ' + item.colorClass}>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">{item.bin}</p>
              <h3 className="text-base font-bold mt-1">{item.title}</h3>
              <p className="text-sm text-gray-800 mt-1">{item.examples}</p>
              <p className="text-xs text-gray-600 mt-2">{item.tip}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Community;