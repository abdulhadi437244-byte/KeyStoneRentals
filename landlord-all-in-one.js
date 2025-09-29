// landlord-all-in-one.js
const express = require("express");
const cors = require("cors");
const stripe = require("stripe")("YOUR_STRIPE_SECRET_KEY"); // Replace with your Stripe secret key
const bodyParser = require("body-parser");
const path = require("path");

const app = express();
app.use(cors());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// In-memory storage for applications and property images
let applications = [];
let propertyImages = [];

// Stripe checkout session
app.post("/create-checkout-session", async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: "Rental Application Fee" },
            unit_amount: 5000, // $50
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: "http://localhost:4242/application-form",
      cancel_url: "http://localhost:4242/cancel",
    });
    res.json({ url: session.url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit application form
app.post("/submit-application", (req, res) => {
  const { name, email, phone } = req.body;
  applications.push({ name, email, phone, date: new Date() });
  res.json({ success: true });
});

// Upload property images (base64)
app.post("/upload-property", (req, res) => {
  const { imageData } = req.body;
  if (imageData) propertyImages.push(imageData);
  res.json({ success: true });
});

// Serve all frontend from root
app.get("/", (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Landlord App</title>
<style>
body { font-family: Arial; padding: 20px; background: #f0f0f0; }
button { padding: 10px 20px; background: #facc15; border: none; color: white; cursor: pointer; }
input { padding: 5px; margin: 5px 0; width: 300px; }
img { max-width: 100%; height: auto; display:block; margin-bottom: 10px; }
.section { background: white; padding: 15px; margin-bottom: 20px; border-radius: 10px; }
</style>
</head>
<body>

<h1>My Rental Properties</h1>
<div class="section">
  <button onclick="payNow()">Apply Now - $50</button>
</div>

<div class="section">
<h2>Upload Property Photos</h2>
<input type="file" id="propertyInput" />
<button onclick="uploadProperty()">Upload</button>
<div id="gallery"></div>
</div>

<div class="section" id="applicationFormSection" style="display:none;">
<h2>Application Form</h2>
<form id="applicationForm">
  <input type="text" placeholder="Full Name" name="name" required /><br/>
  <input type="email" placeholder="Email" name="email" required /><br/>
  <input type="tel" placeholder="Phone" name="phone" required /><br/>
  <button type="submit">Submit Application</button>
</form>
<div id="formMessage"></div>
</div>

<script>
async function payNow() {
  const res = await fetch('/create-checkout-session', { method: 'POST' });
  const data = await res.json();
  window.location.href = data.url;
}

// Upload property photo
function uploadProperty() {
  const fileInput = document.getElementById('propertyInput');
  if(fileInput.files.length === 0) return alert("Select an image first.");
  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64 = e.target.result;
    await fetch('/upload-property', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageData: base64 })
    });
    displayGallery();
  };
  reader.readAsDataURL(fileInput.files[0]);
}

// Display uploaded images
function displayGallery() {
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';
  fetch('/get-properties').then(r=>r.json()).then(images=>{
    images.forEach(img => {
      const imageEl = document.createElement('img');
      imageEl.src = img;
      gallery.appendChild(imageEl);
    });
  });
}

// Handle application form
document.getElementById('applicationForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const formData = new FormData(e.target);
  const obj = {};
  formData.forEach((v,k)=>obj[k]=v);
  const res = await fetch('/submit-application', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(obj)
  });
  const data = await res.json();
  if(data.success){
    document.getElementById('formMessage').innerText = "Application submitted!";
    e.target.reset();
  }
});

// Show application form after payment
if(window.location.pathname === '/application-form'){
  document.getElementById('applicationFormSection').style.display='block';
}

// Display gallery on load
displayGallery();
</script>
</body>
</html>
  `);
});

// Endpoint to get uploaded properties
app.get("/get-properties", (req, res) => {
  res.json(propertyImages);
});

// Cancel page
app.get("/cancel", (req, res) => {
  res.send("<h1>Payment Cancelled</h1><p>Your application was not completed.</p>");
});

app.listen(4242, () => console.log("Landlord app running on http://localhost:4242"));
