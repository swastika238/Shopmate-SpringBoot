import React from 'react';

const Heading = ({ highlight, heading }) => {
  return (
    <div className="w-fit mx-auto text-center">
      <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
        <span className="text-indigo-600 underline decoration-cyan-400 decoration-4 underline-offset-4">
          {highlight}
        </span>{' '}
        {heading}
      </h2>
    </div>
  );
};

export default Heading;
