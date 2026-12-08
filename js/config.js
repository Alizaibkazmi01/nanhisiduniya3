/* Public frontend configuration. Never put a Supabase service_role/secret key here. */
window.STORE_CONFIG = {
  storeName: 'NANHI SI DUNIYA',
  whatsapp: '919760485886',
  phone: '+91-9760485886',
  upiId: 'BHARATPE.8Z0O1U1X4O93345@fbpe', // read directly from the shop's BharatPe QR code
  upiName: 'MR. SHAHBAZ KAZMI',
  upiPayeeName: 'BharatPe Merchant', // payee name stored inside the shop's QR code
  currency: 'INR',
  // SIZES: edit these lists to match what you stock. They appear as tick-boxes in the admin dashboard.
  sizePresets: {
    clothing: ['0-3 Months','3-6 Months','6-9 Months','9-12 Months','12-18 Months','18-24 Months','2-3 Years','3-4 Years'],
    shoes: ['17','18','19','20','21','22','23','24']
  },
  // SIZE GUIDES shown to customers. Approximate values: check them against your supplier's chart and edit.
  sizeGuides: {
    clothing: {head: ['Size','Approx. baby height'], rows: [['0-3 Months','50-60 cm'],['3-6 Months','60-67 cm'],['6-9 Months','67-72 cm'],['9-12 Months','72-77 cm'],['12-18 Months','77-84 cm'],['18-24 Months','84-90 cm'],['2-3 Years','90-98 cm'],['3-4 Years','98-104 cm']], note: 'This is an approximate guide and sizes can vary slightly by brand. If unsure, choose the bigger size or message us on WhatsApp.'},
    shoes: {head: ['Size','Approx. foot length'], rows: [['17','9.8 cm'],['18','10.5 cm'],['19','11.2 cm'],['20','11.8 cm'],['21','12.5 cm'],['22','13.2 cm'],['23','13.8 cm'],['24','14.5 cm']], note: 'Measure your baby\'s foot from heel to longest toe and add about 1 cm for growing room. Sizes vary slightly by brand.'}
  },
  supabaseUrl: 'https://cbzsfjhxiwxdzjejyvwe.supabase.co',
  supabaseAnonKey: 'sb_publishable_qiHVxdcW53neYxHt9lMn2Q_F6_KUMJE',
  productBucket: 'product-images'
};
