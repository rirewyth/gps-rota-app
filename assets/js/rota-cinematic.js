/* ROTA+ Cinematic Interactions — Lightweight & Reduced-Motion Aware */
(function () {
  "use strict";

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var header = document.getElementById("siteHeader");
  var topoLayer = document.getElementById("topoLayer");
  var phonePrimary = document.getElementById("phonePrimary");
  var phoneSecondary = document.getElementById("phoneSecondary");

  // Scroll Reveal
  var revealElements = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !prefersReducedMotion) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );

    revealElements.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealElements.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }

  // Scroll-driven Header, Topographic Parallax & Phone Perspective
  var ticking = false;
  function onScroll() {
    var scrollY = window.scrollY || window.pageYOffset;

    if (header) {
      if (scrollY > 24) {
        header.classList.add("scrolled");
      } else {
        header.classList.remove("scrolled");
      }
    }

    if (!prefersReducedMotion && window.innerWidth > 768) {
      if (topoLayer) {
        var topoShift = Math.min(scrollY * 0.08, 90);
        topoLayer.style.transform = "translate3d(0, " + topoShift + "px, 0)";
      }

      if (phonePrimary && phoneSecondary && scrollY < 900) {
        var progress = Math.min(scrollY / 600, 1);
        var rotY1 = -10 + progress * 6;
        var rotX1 = 4 - progress * 3;
        phonePrimary.style.transform =
          "rotateY(" + rotY1.toFixed(2) + "deg) rotateX(" + rotX1.toFixed(2) + "deg) translateZ(20px)";

        var rotY2 = -14 + progress * 7;
        var rotX2 = 5 - progress * 3;
        phoneSecondary.style.transform =
          "rotateY(" + rotY2.toFixed(2) + "deg) rotateX(" + rotX2.toFixed(2) + "deg) translateZ(-20px)";
      }
    }

    ticking = false;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        window.requestAnimationFrame(onScroll);
        ticking = true;
      }
    },
    { passive: true }
  );

  // Initial state check
  onScroll();
})();
