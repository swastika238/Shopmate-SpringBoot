import React from 'react';
import Heading from '../Heading/Heading';
import { FaBolt, FaHeadset, FaMicrochip, FaShieldAlt } from 'react-icons/fa';

const Values = () => {
  const values = [
    {
      id: 1,
      title: 'Official Tech Quality',
      para: 'Every smartphone, laptop, audio device, and accessory is sourced with verified specs and live stock checks.',
      icon: <FaMicrochip className="text-indigo-600" />,
    },
    {
      id: 2,
      title: 'Protected Checkout',
      para: 'JWT-authenticated orders and multi-gateway payments across Card, Khalti, eSewa, and Bank Transfer.',
      icon: <FaShieldAlt className="text-cyan-600" />,
    },
    {
      id: 3,
      title: 'AI-Powered Discovery',
      para: 'Hybrid ML recommendations and RAG-grounded support help you pick the right hardware faster.',
      icon: <FaBolt className="text-indigo-600" />,
    },
    {
      id: 4,
      title: 'Real-Time Order Tracking',
      para: 'Instant order and payment notifications keep you updated from checkout through delivery.',
      icon: <FaHeadset className="text-cyan-600" />,
    },
  ];

  return (
    <section className="py-16">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
        <Heading highlight="Why" heading="SHOPMate" />

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
          {values.map((item) => (
            <div
              key={item.id}
              className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:border-indigo-200 transition flex flex-col gap-3"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-2xl">
                {item.icon}
              </div>
              <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.para}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Values;
