-- CreateIndex
CREATE INDEX "Event_title_idx" ON "Event"("title");

-- CreateIndex
CREATE INDEX "Event_format_status_startAt_idx" ON "Event"("format", "status", "startAt");

-- CreateIndex
CREATE INDEX "TicketType_isActive_priceMinor_idx" ON "TicketType"("isActive", "priceMinor");
