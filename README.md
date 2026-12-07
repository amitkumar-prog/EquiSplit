# 🍽️ EquiSplit – Smart Dinner Bill Splitter

**Split bills fairly. Track payments easily. Enjoy every gathering!**

EquiSplit is a web-based bill-splitting application that helps friends and groups divide dinner or outing expenses fairly. It calculates individual contributions, tracks payment status, and stores bill history using MongoDB.

## ✨ Features

- **Smart Bill Splitting:** Divide expenses equally among participants.
- **Custom Names:** Add personalized names for each participant.
- **Tip Calculation:** Include percentage-based or custom tips.
- **Round-Up Option:** Round individual shares for convenient payments.
- **Payment Tracking:** Mark participants as paid or pending.
- **Bill History:** Save and retrieve previous bills.
- **Edit & Delete:** Update or permanently delete saved bills.
- **Currency Support:** Select the currency for bill calculations.
- **Dark & Light Theme:** Switch between visual themes.
- **Share Bill Summary:** Share the calculated bill details.
- **Responsive Design:** Use the application across different screen sizes.

## 🛠️ Tech Stack

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Node.js
- Express.js

**Database**
- MongoDB Atlas
- Mongoose

**Tools**
- Git & GitHub
- Visual Studio Code
- Postman

## 📁 Project Structure

```text
EquiSplit/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   └── server.js
│   ├── .gitignore
│   └── package.json
├── src/
├── index.html
├── script.js
├── style.css
├── package.json
├── README.md
└── .gitignore
```

## ⚙️ Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/EquiSplit.git
cd EquiSplit
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` folder:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
```

Replace the placeholder with your MongoDB Atlas connection string.

### 3. Start the backend server

```bash
npm run dev
```

The backend will run at:

```text
http://localhost:5000
```

### 4. Run the frontend

Open the project root folder using VS Code and launch `index.html` using the Live Server extension.

Make sure the frontend API configuration points to:

```javascript
const API_BASE_URL = 'http://localhost:5000/api';
```

## 🔗 API Endpoints

Base URL: `/api/bills`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a new bill |
| GET | `/` | Fetch all bills |
| PUT | `/:billId` | Update an existing bill |
| PATCH | `/:billId/participants/:index` | Update payment status |
| DELETE | `/:billId` | Delete a bill |

## 🗄️ Database

EquiSplit uses MongoDB Atlas to store bill information, including:

- Bill title
- Total amount
- Currency
- Participant names
- Individual amounts
- Payment status
- Creation and update timestamps

## 🔒 Environment Variables

Never upload your `.env` file or MongoDB credentials to GitHub.

Keep sensitive configuration in environment variables.

## 🚀 Future Improvements

- User authentication
- Individual user accounts
- Group expense management
- Advanced expense analytics
- Downloadable bill reports

## 👨‍💻 Project Status

**Development in Progress**

EquiSplit is being developed as a full-stack academic major project.

---

If you find this project useful, consider giving the repository a ⭐!

**Built with ❤️ using JavaScript, Node.js, Express and MongoDB.**