"use client";

import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ReviewItem {
  id: number;
  name: string;
  rating: number;
  content: string;
}

interface HomeReviewsProps {
  reviews: ReviewItem[];
}

export default function HomeReviews({ reviews }: HomeReviewsProps) {
  const [mounted, setMounted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [itemsPerView, setItemsPerView] = useState(3);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Set mounted on client
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setItemsPerView(1);
      } else if (window.innerWidth < 1024) {
        setItemsPerView(2);
      } else {
        setItemsPerView(3);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [mounted]);

  // Reset index if list changes or itemsPerView changes
  useEffect(() => {
    setCurrentIndex(0);
  }, [reviews, itemsPerView]);

  const maxIndex = Math.max(0, reviews.length - itemsPerView);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  };

  // Autoplay Effect (2 seconds)
  useEffect(() => {
    if (!mounted || reviews.length <= itemsPerView) return;

    const interval = setInterval(() => {
      nextSlide();
    }, 2000);

    return () => clearInterval(interval);
  }, [currentIndex, maxIndex, reviews.length, itemsPerView, mounted]);

  // Touch Swipe Handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diffX = touchStartX.current - touchEndX.current;
    const threshold = 50; // minimum distance to swipe

    if (diffX > threshold) {
      nextSlide();
    } else if (diffX < -threshold) {
      prevSlide();
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Server-side (or pre-hydration) rendering: Render static layout to avoid hydration issues
  if (!mounted) {
    return (
      <section className="container-shop py-6">
        <div className="mb-4">
          <h2 className="section-title">Review khách hàng</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {reviews.slice(0, 3).map((review, idx) => (
            <div key={review.id} className={`${idx >= 1 ? "hidden sm:block" : ""} ${idx >= 2 ? "hidden md:block" : ""}`}>
              <article className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
                <h3 className="mb-1 text-base font-semibold text-foreground">{review.name}</h3>
                <p className="mb-2 text-sm text-primary">{"★".repeat(review.rating)}</p>
                <p className="text-sm text-neutral-600 leading-relaxed">{review.content}</p>
              </article>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="container-shop py-6">
      <div className="mb-4">
        <h2 className="section-title">Review khách hàng</h2>
      </div>

      {/* Outer wrapper with padding for side navigation arrows */}
      <div className="relative w-full px-2 sm:px-8">
        
        {/* Floating Left Arrow (semi-transparent) */}
        {reviews.length > itemsPerView && (
          <button
            onClick={prevSlide}
            className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-500 shadow-sm opacity-30 hover:opacity-100 transition-opacity duration-200 active:scale-90 cursor-pointer"
            title="Xem đánh giá trước"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {/* Viewport container */}
        <div 
          className="overflow-hidden relative w-full px-2"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div 
            className="flex transition-transform duration-500 ease-in-out"
            style={{ 
              transform: `translate3d(-${currentIndex * (100 / reviews.length)}%, 0, 0)`,
              width: `${(reviews.length / itemsPerView) * 100}%`
            }}
          >
            {reviews.map((review) => (
              <div 
                key={review.id} 
                style={{ width: `${100 / reviews.length}%` }} 
                className="px-2.5 flex-shrink-0"
              >
                <article className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm hover:border-primary/20 hover:shadow-md transition duration-300 min-h-[130px]">
                  <h3 className="mb-1 text-base font-semibold text-foreground">{review.name}</h3>
                  <p className="mb-2 text-sm text-primary">{"★".repeat(review.rating)}</p>
                  <p className="text-sm text-neutral-600 leading-relaxed">{review.content}</p>
                </article>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Right Arrow (semi-transparent) */}
        {reviews.length > itemsPerView && (
          <button
            onClick={nextSlide}
            className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-500 shadow-sm opacity-30 hover:opacity-100 transition-opacity duration-200 active:scale-90 cursor-pointer"
            title="Xem đánh giá tiếp theo"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Dots Indicator */}
      {reviews.length > itemsPerView && (
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === currentIndex ? "w-5 bg-primary" : "w-2 bg-slate-200"
              }`}
              title={`Chuyển tới slide ${idx + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
