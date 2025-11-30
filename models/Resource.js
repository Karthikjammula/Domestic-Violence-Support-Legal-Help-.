
const mongoose = require('mongoose');

const ResourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  category: {
    type: String, // e.g. 'legal', 'health', 'safety', 'counselling'
    required: true
  },
  description: {
    type: String,
    required: true
  },
  link: {
    type: String
  },
  forRoles: {
    type: [String], // ['victim', 'counsellor', 'legal', 'admin']
    default: ['victim', 'counsellor', 'legal', 'admin']
  }
}, { timestamps: true });

module.exports = mongoose.model('Resource', ResourceSchema);
