export const PAYMENT_LINKS = {
  6:  "https://superprofile.bio/vp/sanchay-founding-pass",        // ₹499 (6 Mo)
  12: "https://superprofile.bio/vp/sanchay-founding-pass",        // ₹499 (1 Yr Founding Offer)
  24: "https://superprofile.bio/vp/product-6b35e181a6da830007418191", // ₹1,499 (2 Yr)
  36: "https://superprofile.bio/vp/product-6b35e18628d2f00007751d02", // ₹1,999 (3 Yr)
  72: "https://superprofile.bio/vp/product-6b35e189a6da8300074184b6", // ₹2,999 (6 Yr)
};

export function redirectToPayment(lockMonths, existingHundiCount) {
  if (existingHundiCount >= 6) {
    alert("Maximum 6 Hundis limit reached.");
    return;
  }
  const url = PAYMENT_LINKS[Number(lockMonths)] || PAYMENT_LINKS[6];
  window.location.href = url;
}
