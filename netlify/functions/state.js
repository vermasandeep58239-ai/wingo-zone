const admin = require("firebase-admin");

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(
    process.env.FIREBASE_SERVICE_ACCOUNT
  );
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

exports.handler = async function (event) {
  try {
    if (event.httpMethod !== "GET") {
      return {
        statusCode: 405,
        body: "Method not allowed"
      };
    }

    const token = (event.headers.authorization || "").replace("Bearer ", "");
    if (!token) {
      return { statusCode: 401, body: "Login required" };
    }

    await admin.auth().verifyIdToken(token);

    const ref = db.collection("game").doc("sharedState");

    const state = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      let data = snap.exists ? snap.data() : null;
      const now = Date.now();

      if (!data) {
        data = {
          number: Math.floor(Math.random() * 10),
          history: [],
          nextAt: now + 30000,
          round: 1
        };
      }

      while (now >= data.nextAt) {
        const n = Math.floor(Math.random() * 10);
        data.number = n;
        data.history.unshift({
          round: data.round,
          number: n,
          size: n >= 5 ? "Big" : "Small"
        });
        data.history = data.history.slice(0, 20);
        data.round++;
        data.nextAt += 30000;
      }

      tx.set(ref, data);
      return data;
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: "Server error"
    };
  }
};
