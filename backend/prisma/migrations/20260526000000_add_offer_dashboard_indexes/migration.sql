-- CreateIndex
CREATE INDEX "Offer_is_active_posted_at_idx" ON "Offer"("is_active", "posted_at" DESC);

-- CreateIndex
CREATE INDEX "Offer_location_idx" ON "Offer"("location");
