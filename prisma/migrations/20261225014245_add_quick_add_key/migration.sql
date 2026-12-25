-- CreateTable
CREATE TABLE "QuickAddKey" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "lastExpenseAt" TIMESTAMP(3),
    "lastExpenseHash" TEXT,

    CONSTRAINT "QuickAddKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuickAddKey_tokenHash_key" ON "QuickAddKey"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "QuickAddKey_userId_key" ON "QuickAddKey"("userId");

-- CreateIndex
CREATE INDEX "QuickAddKey_bookId_idx" ON "QuickAddKey"("bookId");

-- AddForeignKey
ALTER TABLE "QuickAddKey" ADD CONSTRAINT "QuickAddKey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickAddKey" ADD CONSTRAINT "QuickAddKey_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QuickAddKey" ENABLE ROW LEVEL SECURITY;
