# Blog Website Specification

## Features
- **Responsive UI**: Modern, clean design using Inter font.
- **Post Creation**: Form to add new blog posts (Title, Content, Category, Author).
- **Post Feed**: Display posts with timestamps and tags.
- **Persistence**: Save posts to LocalStorage so they persist on refresh.
- **Search/Filter**: Filter posts by category or search by title.
- **Comments Section**: Basic commenting on each post.

## Technical Stack
- HTML5 / CSS3 (Variables, Flexbox/Grid)
- Vanilla JavaScript (ES6+)
- LocalStorage for data persistence

## Implementation Plan
1.  **Refine UI**: Update `style.css` for a professional look.
2.  **Data Layer**: Implement a `Storage` module in `script.js` to handle CRUD.
3.  **UI Logic**:
    -   Render post list dynamically.
    -   Handle form submission.
    -   Add "Delete" functionality.
    -   Add "Like" functionality.
4.  **Enhancements**: Add categories and a search bar.
