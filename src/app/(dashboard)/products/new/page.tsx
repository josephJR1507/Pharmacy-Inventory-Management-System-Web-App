"use client";

import { ProductForm } from "@/components/products/product-form";

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Add New Product</h1>
        <p className="text-muted-foreground">
          Create a new product with units and pricing
        </p>
      </div>
      <ProductForm />
    </div>
  );
}
