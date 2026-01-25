document.addEventListener('DOMContentLoaded', () => {
    const blogForm = document.getElementById('blog-form');
    const postsList = document.getElementById('posts-list');

    // Load posts from localStorage
    let posts = JSON.parse(localStorage.getItem('blog_posts')) || [];

    function renderPosts() {
        postsList.innerHTML = '';
        posts.slice().reverse().forEach((post, index) => {
            const postElement = document.createElement('div');
            postElement.className = 'post';
            postElement.innerHTML = `
                <h3>${escapeHtml(post.title)}</h3>
                <small>Posted on ${post.date}</small>
                <p>${escapeHtml(post.content).replace(/\n/g, '<br>')}</p>
            `;
            postsList.appendChild(postElement);
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    blogForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const title = document.getElementById('title').value;
        const content = document.getElementById('content').value;
        const date = new Date().toLocaleString();

        const newPost = { title, content, date };
        posts.push(newPost);
        localStorage.setItem('blog_posts', JSON.stringify(posts));

        blogForm.reset();
        renderPosts();
    });

    renderPosts();
});