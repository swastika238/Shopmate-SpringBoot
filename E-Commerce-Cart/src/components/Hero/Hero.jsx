import React from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaBolt, FaMicrochip, FaShieldAlt } from 'react-icons/fa';
import { resolveProductImage } from '../../utils/productMedia';

const Hero = ({ featuredProducts = [] }) => {
  const heroCards = featuredProducts.slice(0, 4);

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white py-14 md:py-20 border-b border-slate-800"
    >
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-[1400px] mx-auto px-6 lg:px-10 grid lg:grid-cols-2 items-center gap-12">
        {/* Text Content */}
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-400/30 text-cyan-300 text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-full">
            <FaMicrochip className="text-cyan-400" /> Next-Gen Tech · AI-Powered Storefront
          </span>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight">
            Flagship{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-indigo-400 bg-clip-text text-transparent">
              Smartphones, Laptops & Audio
            </span>{' '}
            Built for You
          </h1>

          <p className="max-w-xl text-slate-300 text-base sm:text-lg leading-relaxed">
            Shop live verified electronics inventory, explore ML-powered personalized picks,
            track orders in real time, and get instant help from our AI shopping assistant.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-600 hover:to-cyan-600 text-white px-7 py-3.5 rounded-full font-bold text-base shadow-lg shadow-indigo-500/30 transition"
            >
              Shop Electronics <FaArrowRight />
            </Link>
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 px-6 py-3.5 rounded-full font-semibold text-base transition"
            >
              Track Orders
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg text-xs sm:text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <FaBolt className="text-cyan-400 shrink-0" />
              <span className="font-medium">Live Stock Sync</span>
            </div>
            <div className="flex items-center gap-2">
              <FaShieldAlt className="text-indigo-400 shrink-0" />
              <span className="font-medium">JWT Checkout</span>
            </div>
            <div className="flex items-center gap-2">
              <FaMicrochip className="text-cyan-400 shrink-0" />
              <span className="font-medium">Hybrid ML Picks</span>
            </div>
          </div>
        </div>

        {/* Dynamic Live Tech Showcase */}
        <div className="grid grid-cols-2 gap-4">
          {heroCards.length > 0 ? (
            heroCards.map((product) => (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                className="group rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 hover:bg-white/15 hover:border-cyan-400/40 transition flex flex-col justify-between"
              >
                <div className="h-32 rounded-xl bg-white/95 p-3 flex items-center justify-center overflow-hidden">
                  <img
                    src={resolveProductImage(product)}
                    alt={product.name}
                    className="h-24 w-24 object-contain group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="mt-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    {product.category}
                  </span>
                  <h3 className="text-sm font-bold text-white truncate mt-0.5">{product.name}</h3>
                  <p className="text-sm font-extrabold text-cyan-400 mt-1">
                    ${Number(product.price || 0).toFixed(2)}
                  </p>
                </div>
              </Link>
            ))
          ) : (
            <div className="col-span-2 rounded-3xl bg-white/5 border border-white/10 p-8 text-center space-y-3">
              <FaMicrochip className="mx-auto text-4xl text-cyan-400" />
              <h3 className="text-lg font-bold">SHOPMate Electronics Hub</h3>
              <p className="text-sm text-slate-300">
                Smartphones, Laptops, Audio & Accessories powered by Spring Boot Microservices.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Hero;
