"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Fires once per real page view regardless of the page's own ISR caching
 * (spec §4.7 "every public page hit inserts a product_scans row") — the
 * page itself is `revalidate = 300`, so logging from the server render
 * would only fire once per cache window, not per visitor.
 */
export function ProductScanLogger({ productId }: { productId: string }) {
  useEffect(() => {
    const supabase = createClient();
    // rpc() is a lazy thenable — it never sends the request unless awaited
    // or .then()'d, so this needs an async wrapper, not a bare call.
    (async () => {
      const { data } = await supabase.auth.getUser();
      await supabase.rpc("log_product_scan", {
        p_product_id: productId,
        p_user_agent: navigator.userAgent,
        p_is_internal: !!data.user,
      });
    })();
  }, [productId]);

  return null;
}
