
const mongoose = require('mongoose');

const SupportRequestSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  contact: {
    type: String, // phone / email / other safe contact
    required: true
  },
  type: {
    type: String, // 'counselling', 'legal', 'emergency'
    required: true
  },
  description: {
    type: String,
    required: true
  },
  dangerLevel: {
    type: String, // 'low', 'medium', 'high'
    default: 'medium'
  }
}, { timestamps: true });

module.exports = mongoose.model('SupportRequest', SupportRequestSchema);
