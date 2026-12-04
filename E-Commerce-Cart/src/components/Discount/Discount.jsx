import React from 'react';
import { Link } from 'react-router-dom';
import { FaBolt, FaHeadphones, FaLaptop, FaMobileAlt } from 'react-icons/fa';

const Discount = () => {
  return (
    <section className="max-w-[1400px] mx-auto px-6 lg:px-10 py-10">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Banner 1: Smartphones & Fast Charging */}
        <div className="relative rounded-3xl overflow-hidden shadow-lg bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-8 text-white flex flex-col justify-between min-h-[230px]">
          <div className="absolute right-6 bottom-6 opacity-15 text-8xl pointer-events-none">
            <FaMobileAlt />
          </div>
          <div className="space-y-3 max-w-md relative">
            <span className="inline-flex items-center gap-1.5 bg-cyan-400 text-slate-950 text-xs font-extrabold px-3 py-1 rounded-full">
              <FaBolt /> 5G & Fast Charging
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold">
              Flagship <span className="text-cyan-300">Smartphones</span> & GaN Gear
            </h3>
            <p className="text-sm text-indigo-100">
              Discover AMOLED 5G phones and 65W USB-C adapters with real-time stock verification.
            </p>
          </div>
          <div className="pt-4 relative">
            <Link
              to="/products?category=smartphones"
              className="inline-block px-5 py-2.5 rounded-full bg-white text-slate-900 font-bold text-sm hover:bg-cyan-300 transition"
            >
              Shop Smartphones
            </Link>
          </div>
        </div>

        {/* Banner 2: Laptops & Audio */}
        <div className="relative rounded-3xl overflow-hidden shadow-lg bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-900 p-8 text-white flex flex-col justify-between min-h-[230px]">
          <div className="absolute right-6 bottom-6 opacity-15 text-8xl flex gap-2 pointer-events-none">
            <FaLaptop />
            <FaHeadphones />
          </div>
          <div className="space-y-3 max-w-md relative">
            <span className="inline-flex items-center gap-1.5 bg-indigo-500 text-white text-xs font-extrabold px-3 py-1 rounded-full">
              Pro Workspace
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold">
              Developer <span className="text-cyan-300">Laptops</span> & ANC Audio
            </h3>
            <p className="text-sm text-slate-200">
              Lightweight NVMe ultrabooks and active noise-cancelling headphones with Card, Khalti, eSewa & Bank Transfer.
            </p>
          </div>
          <div className="pt-4 flex flex-wrap gap-3 relative">
            <Link
              to="/products?category=laptops"
              className="inline-block px-5 py-2.5 rounded-full bg-cyan-400 text-slate-950 font-bold text-sm hover:bg-cyan-300 transition"
            >
              Explore Laptops
            </Link>
            <Link
              to="/products?category=audio"
              className="inline-block px-5 py-2.5 rounded-full bg-white/10 border border-white/20 text-white font-bold text-sm hover:bg-white/20 transition"
            >
              Browse Audio
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Discount;
