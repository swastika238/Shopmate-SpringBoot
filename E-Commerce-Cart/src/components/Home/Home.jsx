import React, { useCallback, useEffect, useState } from 'react';
import Hero from '../Hero/Hero';
import Section from '../Section/Section';
import Values from '../Values/Values';
import Products from '../Products/Products';
import Discount from '../Discount/Discount';
import RecommendationSection from '../Recommendations/RecommendationSection';
import { shopmateApi } from '../../services/shopmateApi';

const Home = () => {
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [catalogCategories, setCatalogCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        shopmateApi.getProducts(),
        shopmateApi.getCategories(),
      ]);
      setCatalogProducts(Array.isArray(prods) ? prods : []);
      setCatalogCategories(Array.isArray(cats) ? cats : []);
    } catch (err) {
      setError(err.message || 'Unable to connect to product-service');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  return (
    <div>
      <Hero featuredProducts={catalogProducts} />
      <Section
        preloadedCategories={catalogCategories}
        preloadedLoading={loading}
        preloadedError={error}
        onRetry={loadHomeData}
      />
      <Products
        preloadedProducts={catalogProducts}
        preloadedCategories={catalogCategories}
        preloadedLoading={loading}
        preloadedError={error}
        onRetry={loadHomeData}
      />
      <RecommendationSection
        catalogProducts={catalogProducts}
        title="Recommended Electronics For You"
      />
      <Discount />
      <Values />
    </div>
  );
};

export default Home;
