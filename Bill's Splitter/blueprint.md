# Bill Splitter Application Blueprint

## Overview

This application is a bill-splitting tool that allows users to create and manage shared expenses. Users can create groups, add bills, and track debts. The application is built using modern, framework-less web technologies and leverages Firebase for backend services.

## Style and Design

- **Aesthetics:** The application aims for a clean, modern, and intuitive user interface. It uses a consistent color scheme, typography, and layout across all pages.
- **Layout:** The application is responsive and works well on both mobile and web devices.
- **Iconography:** The application uses icons to enhance usability and provide a clear visual language for navigation and actions.
- **Interactivity:** Interactive elements such as buttons and forms have clear visual feedback to indicate their state.

## Features

### Core Features

- **User Authentication:** Users can sign up and log in to the application.
- **Group Management:** Users can create and manage groups of friends to split bills with.
    - **Group Image Capture:** Users can use their device's camera to capture and set a profile image for their groups.
- **Bill Creation:** Users can add new bills, specifying the total amount, description, and participants.
- **Debt Tracking:** The application automatically calculates and tracks who owes whom.
- **Settlement:** Users can mark their debts as settled.
- **Notifications:** Users receive notifications about new bills and settled debts.

### Technical Features

- **Web Components:** The application uses Web Components to create reusable UI elements.
- **Modern CSS:** The application uses modern CSS features such as Container Queries, Cascade Layers, and CSS Variables for styling.
- **Modern JavaScript:** The application uses modern JavaScript features such as ES Modules, Async/Await, and the Fetch API.
- **Firebase Integration:** The application uses Firebase for authentication, database, storage, and hosting.
- **Shared UI Logic:** The application uses a shared `shared-ui.js` file to manage common UI components and functionality, such as the notification panel.

## Current Plan

- **Implement Group Image Capture:** Add the ability for users to capture an image for a new group using their device's camera.
    - **UI Changes (`groups.html`):** Added a file input with `capture="user"` to access the camera, a button to trigger it, and an image preview element.
    - **Logic (`groups.js`):** Implemented functionality to handle image capture, upload the image to Firebase Storage, and associate the image URL with the newly created group in Firestore. The group list and details now display the captured image.
