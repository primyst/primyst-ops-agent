INSERT INTO products (sku, name, aliases, unit_price) VALUES
  ('RICE-50', 'Long grain rice 50kg', '["rice", "big rice"]', 42.00),
  ('OIL-25', 'Vegetable oil 25L', '["oil", "veg oil"]', 31.50),
  ('SUG-25', 'White sugar 25kg', '["sugar"]', 22.00),
  ('TOM-24', 'Tinned tomatoes, case of 24', '["tomatoes", "tin tomatoes"]', 14.75);

INSERT INTO inventory (product_id, quantity_on_hand)
  SELECT id, 100 FROM products;
