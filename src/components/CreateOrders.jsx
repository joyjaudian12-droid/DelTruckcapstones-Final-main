import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, User, Edit, FileText, Settings, Truck, LogOut, ArrowLeft, Plus, Phone, MapPin, FileText as NotesIcon, CheckCircle, Trash2, X, ChevronDown } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import useStore from '../store/useStore';
import deltrackLogo from '../assets/deltrack-logo.png';

const CreateOrders = ({ onBack, orders: propOrders, setOrders: propSetOrders, onOrderCreated, startWithForm = false }) => {
  // Use Zustand store for orders management
  const { orders: storeOrders, createOrder, deleteOrder, triggerUpdate, users } = useStore();
  const navigate = useNavigate();

  // Use store orders if available, fallback to props or local
  const orders = storeOrders.length > 0 ? storeOrders : (propOrders !== undefined ? propOrders : []);
  const setOrders = propSetOrders !== undefined ? propSetOrders : (() => {});

  const [showForm, setShowForm] = useState(startWithForm);
  const [currentOrder, setCurrentOrder] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    productName: 'Papaya',
    quantity: '',
    deliveryNotes: '',
    time: '',
    date: '',
    driverName: '', // Display name (text input)
    truckPlateNumber: '', // Truck plate number
    helperName: '', // Display name (text input)
    assignedDriverUsername: '', // User account assignment (dropdown)
    assignedHelperUsername: '', // User account assignment (dropdown)
    id: null
  });
  const [qrUrl, setQrUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [createdOrder, setCreatedOrder] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const initializedRef = useRef(false);
  const [savedCustomers, setSavedCustomers] = useState([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const customerInputRef = useRef(null);
  const customerDropdownRef = useRef(null);
  const [savedProducts, setSavedProducts] = useState([]);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newProductName, setNewProductName] = useState('');



  // Load saved customers from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('deltruck-saved-customers');
    if (stored) {
      try {
        setSavedCustomers(JSON.parse(stored));
      } catch (error) {
        console.error('Error loading saved customers:', error);
      }
    }
  }, []);

  // Load saved products from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('deltruck-saved-products');
    if (stored) {
      try {
        setSavedProducts(JSON.parse(stored));
      } catch (error) {
        console.error('Error loading saved products:', error);
      }
    }
  }, []);

  // Save customers to localStorage whenever it changes
  useEffect(() => {
    if (savedCustomers.length > 0 || localStorage.getItem('deltruck-saved-customers')) {
      localStorage.setItem('deltruck-saved-customers', JSON.stringify(savedCustomers));
    }
  }, [savedCustomers]);

  // Save products to localStorage whenever it changes
  useEffect(() => {
    if (savedProducts.length > 0 || localStorage.getItem('deltruck-saved-products')) {
      localStorage.setItem('deltruck-saved-products', JSON.stringify(savedProducts));
    }
  }, [savedProducts]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(event.target) &&
        customerInputRef.current &&
        !customerInputRef.current.contains(event.target)
      ) {
        setShowCustomerDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Initialize form when startWithForm is true (only once on mount)
  useEffect(() => {
    if (startWithForm && showForm && !initializedRef.current) {
      const id = Date.now();
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      const minutesStr = minutes < 10 ? '0' + minutes : minutes;
      const currentTime = `${hours}:${minutesStr} ${ampm}`;
      
      setCurrentOrder({
        id,
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        productName: 'Papaya',
        quantity: '',
        deliveryNotes: '',
        time: currentTime,
        date: new Date().toISOString().split('T')[0],
        driverName: '',
        truckPlateNumber: '',
        helperName: '',
        assignedDriverUsername: '',
        assignedHelperUsername: ''
      });
      setErrors({});
      initializedRef.current = true;
    }
  }, [startWithForm, showForm]);

  useEffect(() => {
    if (showForm && currentOrder.id) {
      try {
        setQrUrl(`${window.location.origin}/?page=delivery-received&data=${encodeURIComponent(JSON.stringify(currentOrder))}`);
      } catch (error) {
        console.error('Error generating QR URL:', error);
        setQrUrl('');
      }
    } else {
      setQrUrl('');
    }
  }, [currentOrder, showForm]);

  const getCurrentTime = () => {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr} ${ampm}`;
  };

  // Check if a driver/helper is currently on delivery (has pending orders)
  const isOnDelivery = (user) => {
    if (!user || !orders) return false;
    // Check if user has any pending orders assigned to them
    // Match by fullName (primary) or assignedDriverUsername/assignedHelperUsername (if available)
    const pendingOrders = orders.filter(order => order.status === 'pending');
    return pendingOrders.some(order => {
      // Primary check: match by name (this is what's stored in database)
      const matchesName = order.driverName === user.fullName || order.helperName === user.fullName;
      // Secondary check: match by username (if order has this field)
      const matchesUsername = order.assignedDriverUsername === user.username || order.assignedHelperUsername === user.username;
      return matchesName || matchesUsername;
    });
  };

  // Get status of a driver/helper
  const getDriverHelperStatus = (user) => {
    if (!user) return 'unknown';
    if (user.isAvailable === false) return 'unavailable';
    if (isOnDelivery(user)) return 'on-delivery';
    return 'available';
  };

  // Get status text and color
  const getStatusInfo = (status) => {
    switch (status) {
      case 'available':
        return { text: 'Available', color: 'text-green-600', bgColor: 'bg-green-100', borderColor: 'border-green-300' };
      case 'on-delivery':
        return { text: 'On Delivery', color: 'text-orange-600', bgColor: 'bg-orange-100', borderColor: 'border-orange-300' };
      case 'unavailable':
        return { text: 'Unavailable', color: 'text-red-600', bgColor: 'bg-red-100', borderColor: 'border-red-300' };
      default:
        return { text: 'Unknown', color: 'text-gray-600', bgColor: 'bg-gray-100', borderColor: 'border-gray-300' };
    }
  };

  // Save customer to saved customers list
  const saveCustomer = (customerName) => {
    if (!customerName || !customerName.trim()) return;
    
    const trimmedName = customerName.trim();
    // Check for duplicates (case-insensitive)
    const isDuplicate = savedCustomers.some(
      customer => customer.toLowerCase() === trimmedName.toLowerCase()
    );
    
    if (!isDuplicate) {
      setSavedCustomers(prev => [...prev, trimmedName].sort());
    }
  };

  // Delete customer from saved customers list
  const deleteCustomer = (customerName, e) => {
    e.stopPropagation();
    setSavedCustomers(prev => prev.filter(customer => customer !== customerName));
  };

  // Add product to saved products list
  const addProduct = (productName) => {
    if (!productName || !productName.trim()) return;
    
    const trimmedName = productName.trim();
    // Check for duplicates (case-insensitive)
    const isDuplicate = savedProducts.some(
      product => product.toLowerCase() === trimmedName.toLowerCase()
    ) || ['Papaya', 'Pineapple', 'Other'].some(
      defaultProduct => defaultProduct.toLowerCase() === trimmedName.toLowerCase()
    );
    
    if (!isDuplicate) {
      setSavedProducts(prev => [...prev, trimmedName].sort());
      setNewProductName('');
      setShowAddProductModal(false);
      // Set the newly added product as selected
      setCurrentOrder(prev => ({ ...prev, productName: trimmedName }));
    } else {
      alert('This product already exists in the list.');
    }
  };

  // Delete product from saved products list
  const deleteProduct = (productName) => {
    setSavedProducts(prev => prev.filter(product => product !== productName));
  };

  // Handle add product modal
  const handleAddProductClick = () => {
    setShowAddProductModal(true);
    setNewProductName('');
  };

  const handleAddProductSubmit = (e) => {
    e.preventDefault();
    addProduct(newProductName);
  };

  // Select customer from dropdown
  const selectCustomer = (customerName, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setCurrentOrder(prev => ({ ...prev, customerName }));
    setShowCustomerDropdown(false);
    // Focus back on input
    if (customerInputRef.current) {
      customerInputRef.current.focus();
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentOrder(prev => ({ ...prev, [name]: value }));
    
    // Show dropdown when typing in customer name field
    if (name === 'customerName') {
      setShowCustomerDropdown(value.length > 0 && savedCustomers.length > 0);
    }
  };

  // Save customer when input loses focus (if not empty)
  const handleCustomerNameBlur = (e) => {
    // Don't close if clicking on dropdown
    if (customerDropdownRef.current && customerDropdownRef.current.contains(e.relatedTarget)) {
      return;
    }
    if (currentOrder.customerName && currentOrder.customerName.trim()) {
      saveCustomer(currentOrder.customerName);
    }
    // Delay closing dropdown to allow click events
    setTimeout(() => {
      if (!customerDropdownRef.current?.contains(document.activeElement)) {
        setShowCustomerDropdown(false);
      }
    }, 200);
  };

  // Handle customer name input focus
  const handleCustomerNameFocus = () => {
    if (savedCustomers.length > 0) {
      setShowCustomerDropdown(true);
    }
  };

  const handleAddClick = () => {
    const id = Date.now();
    setShowForm(true);
    setCurrentOrder({
      id,
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      productName: 'Papaya',
      quantity: '',
      deliveryNotes: '',
      time: getCurrentTime(),
      date: new Date().toISOString().split('T')[0],
      driverName: '',
      truckPlateNumber: '',
      helperName: '',
      assignedDriverUsername: '',
      assignedHelperUsername: ''
    });
    setErrors({});
  };

  const validateForm = () => {
    const newErrors = {};
    if (!currentOrder.customerName.trim()) newErrors.customerName = 'Customer name is required';
    if (!currentOrder.customerPhone.trim()) newErrors.customerPhone = 'Phone number is required';
    if (!currentOrder.customerAddress.trim()) newErrors.customerAddress = 'Address is required';
    if (!currentOrder.productName.trim()) newErrors.productName = 'Product name is required';
    if (!currentOrder.quantity.trim()) newErrors.quantity = 'Quantity is required';
    if (isNaN(currentOrder.quantity) || parseInt(currentOrder.quantity) <= 0) {
      newErrors.quantity = 'Quantity must be a positive number';
    }
    if (!currentOrder.driverName.trim()) newErrors.driverName = 'Driver name is required';
    if (!currentOrder.helperName.trim()) newErrors.helperName = 'Helper name is required';
    return newErrors;
  };

  const printReceipt = async (order) => {
    try {
      console.log('Generating professional receipt for order:', order.id);
      
      // Use A5 landscape format for professional receipt
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a5'
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 10;
      let yPosition = margin;

      // Get contact info from store
      const { contactInfo } = useStore.getState();
      
      // Fix double ORD- prefix issue - define receipt number early
      const receiptNumber = order.id.toString().startsWith('ORD-') ? order.id : `ORD-${order.id}`;
      
      // Enhanced header with gradient-like orange/amber background
      // Using orange-amber gradient colors matching the system
      doc.setFillColor(245, 158, 11); // Orange-600 #F59E0B (primary orange)
      const headerHeight = contactInfo ? 32 : 28;
      doc.rect(0, 0, pageWidth, headerHeight, 'F');
      
      // Add a subtle darker border at bottom of header
      doc.setDrawColor(217, 119, 6); // Orange-700 for border
      doc.setLineWidth(0.5);
      doc.line(0, headerHeight, pageWidth, headerHeight);
      
      // Logo positioning - Left aligned in header with better handling
      const logoSize = 22;
      const logoX = margin + 2;
      const logoY = (headerHeight - logoSize) / 2;
      
      // Improved logo loading using canvas conversion for better compatibility
      let logoLoaded = false;
      try {
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        
        // Convert logo to data URL using canvas for better PDF compatibility
        const loadLogoWithCanvas = () => {
          return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            logoImg.onload = () => {
              try {
                canvas.width = logoImg.width;
                canvas.height = logoImg.height;
                ctx.drawImage(logoImg, 0, 0);
                const logoDataURL = canvas.toDataURL('image/png');
                resolve(logoDataURL);
              } catch (e) {
                console.log('Canvas conversion error:', e);
                resolve(null);
              }
            };
            
            logoImg.onerror = (err) => {
              console.log('Logo image load error:', err);
              resolve(null);
            };
            
            // Vite imports return a URL string, handle both cases
            const logoSrc = typeof deltrackLogo === 'string' 
              ? deltrackLogo 
              : (deltrackLogo?.default || deltrackLogo);
            
            // Set source - Vite will provide a proper URL
            logoImg.src = logoSrc;
            
            // Timeout after 1.5 seconds to allow image to load
            setTimeout(() => {
              if (!logoImg.complete) {
                resolve(null);
              }
            }, 1500);
          });
        };
        
        const logoDataURL = await loadLogoWithCanvas();
        
        if (logoDataURL && logoDataURL !== 'data:,') {
          doc.addImage(logoDataURL, 'PNG', logoX, logoY, logoSize, logoSize);
          logoLoaded = true;
        }
      } catch (logoError) {
        console.log('Logo loading error, using fallback:', logoError);
      }
      
      // Fallback circular logo with 'S' if image fails
      if (!logoLoaded) {
        doc.setFillColor(255, 255, 255);
        doc.circle(logoX + logoSize / 2, headerHeight / 2, logoSize / 2 - 1, 'F');
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.5);
        doc.circle(logoX + logoSize / 2, headerHeight / 2, logoSize / 2 - 1, 'D');
        doc.setTextColor(245, 158, 11);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('S', logoX + logoSize / 2, headerHeight / 2 + 2, { align: 'center' });
      }
      
      // Company name - Centered horizontally, aligned with logo vertically
      const companyX = pageWidth / 2;
      const companyY = headerHeight / 2 - 3;
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      doc.text("SHIRLEY'S TRUCKING", companyX, companyY, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(255, 255, 255);
      doc.text('Professional Delivery Services', companyX, companyY + 5, { align: 'center' });
      
      // Contact info in header - Right aligned with better styling
      if (contactInfo) {
        doc.setFontSize(6);
        doc.setTextColor(255, 255, 255);
        const contactX = pageWidth - margin;
        let contactY = 8;
        if (contactInfo.phone) {
          doc.text(`Phone: ${contactInfo.phone}`, contactX, contactY, { align: 'right' });
          contactY += 3;
        }
        if (contactInfo.email) {
          doc.text(`Email: ${contactInfo.email}`, contactX, contactY, { align: 'right' });
          contactY += 3;
        }
        if (contactInfo.address) {
          const addressLines = doc.splitTextToSize(contactInfo.address, 60);
          doc.text(addressLines, contactX, contactY, { align: 'right' });
        }
      }
      
      yPosition = headerHeight + 8;

      // Receipt details section - Horizontal layout with better styling
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(8);
      
      // Receipt details in a row with orange accents
      const detailStartX = margin;
      let detailX = detailStartX;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6); // Orange-700 for labels
      doc.text('Receipt #:', detailX, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text(receiptNumber, detailX + 22, yPosition);
      
      detailX += 65;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6);
      doc.text('Date:', detailX, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text(order.date, detailX + 12, yPosition);
      
      detailX += 50;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6);
      doc.text('Time:', detailX, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text(order.time, detailX + 12, yPosition);
      
      yPosition += 8;

      // Billing and Shipping Address - Side by side layout with better spacing
      const addressSectionStart = yPosition;
      const leftColX = margin;
      const rightColX = pageWidth / 2 + 5;
      const addressColWidth = (pageWidth / 2) - margin - 5;
      
      // VALENCIA GROWER section (left side) with orange label
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6); // Orange-700
      doc.text('VALENCIA GROWER:', leftColX, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(0, 0, 0);
      yPosition += 4.5;
      doc.setFont('helvetica', 'bold');
      doc.text('Valencia Grower', leftColX, yPosition);
      doc.setFont('helvetica', 'normal');
      yPosition += 4;
      if (contactInfo && contactInfo.phone) {
        doc.text(contactInfo.phone, leftColX, yPosition);
        yPosition += 4;
      }
      if (contactInfo && contactInfo.address) {
        const addressLines = doc.splitTextToSize(contactInfo.address, addressColWidth);
        doc.text(addressLines, leftColX, yPosition);
        yPosition += addressLines.length * 4;
      }
      
      // SHIP TO section (right side) - aligned with VALENCIA GROWER
      let shipY = addressSectionStart;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6); // Orange-700
      doc.text('SHIP TO:', rightColX, shipY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(0, 0, 0);
      shipY += 4.5;
      doc.setFont('helvetica', 'bold');
      doc.text(order.customerName, rightColX, shipY);
      doc.setFont('helvetica', 'normal');
      shipY += 4;
      doc.text(order.customerPhone, rightColX, shipY);
      shipY += 4;
      const shipAddressLines = doc.splitTextToSize(order.customerAddress, addressColWidth);
      doc.text(shipAddressLines, rightColX, shipY);
      
      // Use the maximum Y position from both sections
      yPosition = Math.max(yPosition, shipY + shipAddressLines.length * 4) + 6;

      // Calculate table and QR code layout - side by side
      const qrCodeSize = 50;
      const qrSectionX = pageWidth - margin - qrCodeSize - 5; // Right side
      const tableWidth = qrSectionX - margin - 8; // Leave space between table and QR code
      
      // Save table start position for QR code alignment
      const tableStartY = yPosition;
      
      // Items table header - Enhanced with orange/amber colors matching system
      doc.setFillColor(255, 247, 237); // Light orange/amber background #FFF7ED
      const tableHeaderHeight = 7;
      
      // Add border to table header
      doc.setDrawColor(217, 119, 6); // Orange-700 border
      doc.setLineWidth(0.3);
      
      // Table header - adjusted width to leave space for QR code
      doc.rect(margin, yPosition, tableWidth, tableHeaderHeight, 'F');
      doc.rect(margin, yPosition, tableWidth, tableHeaderHeight, 'D');
      
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 83, 9); // Darker orange for header text
      
      // Calculate column positions for table (adjusted for narrower width)
      const col1X = margin + 3; // QTY
      const col2X = margin + 22; // ProductName
      const col3X = margin + 65; // Driver name
      const col4X = margin + 105; // Helper name
      
      doc.text('QTY', col1X, yPosition + 5);
      doc.text('ProductName', col2X, yPosition + 5);
      doc.text('Driver name', col3X, yPosition + 5);
      doc.text('Helper name', col4X, yPosition + 5);
      
      yPosition += tableHeaderHeight + 1;

      // Item row with border - adjusted width
      doc.setDrawColor(217, 119, 6);
      doc.setLineWidth(0.2);
      const rowHeight = 8;
      doc.rect(margin, yPosition, tableWidth, rowHeight, 'D');
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(7);
      const rowStartY = yPosition + 5;
      
      doc.text(`${order.quantity} pcs`, col1X, rowStartY);
      
      // Product name might be long, so wrap if needed (adjusted width)
      const productLines = doc.splitTextToSize(order.productName, 40);
      doc.text(productLines, col2X, rowStartY);
      
      // Driver name with truck plate number below if available
      doc.text(order.driverName || '-', col3X, rowStartY);
      if (order.truckPlateNumber) {
        doc.setFontSize(6);
        doc.setTextColor(100, 100, 100);
        doc.text(`Plate: ${order.truckPlateNumber}`, col3X, rowStartY + 3.5);
        doc.setFontSize(7);
        doc.setTextColor(0, 0, 0);
      }
      
      // Helper on same line
      doc.text(order.helperName || '-', col4X, rowStartY);
      
      // Adjust yPosition if product name wrapped to multiple lines or truck plate number exists
      const productHeight = productLines.length > 1 ? (productLines.length - 1) * 4 : 0;
      const truckPlateHeight = order.truckPlateNumber ? 3.5 : 0;
      const maxContentHeight = Math.max(productHeight, truckPlateHeight);
      yPosition += Math.max(rowHeight + 1, rowHeight + 1 + maxContentHeight);
      
      if (order.deliveryNotes) {
        yPosition += 2;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(217, 119, 6);
        doc.setFontSize(7);
        doc.text('Notes:', margin, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        yPosition += 4;
        const notesLines = doc.splitTextToSize(order.deliveryNotes, tableWidth - 5);
        doc.text(notesLines, margin, yPosition);
        yPosition += notesLines.length * 4;
      }

      // Position QR code aligned with table - use saved table start position
      const qrY = tableStartY + 2; // Align QR code with table header
      
      // Generate QR Code - Right side in landscape
      const qrCodeData = order.qrCode || order.id;

      try {
        const qrCodeDataURL = await QRCode.toDataURL(qrCodeData, {
          width: 500, // Higher quality for better printing
          margin: 2,
          color: {
            dark: '#000000',
            light: '#FFFFFF'
          },
          errorCorrectionLevel: 'M' // Medium error correction for better scanning
        });

        // QR code border with orange accent
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.5);
        doc.rect(qrSectionX - 2, qrY - 2, qrCodeSize + 4, qrCodeSize + 4, 'D');
        
        // QR code on the right side
        doc.addImage(qrCodeDataURL, 'PNG', qrSectionX, qrY, qrCodeSize, qrCodeSize);
        
        // "Scan for delivery" text above QR code
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 100, 100);
        doc.text('Scan for delivery', qrSectionX + qrCodeSize / 2, qrY - 5, { align: 'center' });
        
        // Order ID below QR code with orange accent
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(217, 119, 6); // Orange-700
        doc.text('Order ID:', qrSectionX + qrCodeSize / 2, qrY + qrCodeSize + 6, { align: 'center' });
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        // Fix double ORD- prefix issue
        const orderIdDisplay = receiptNumber;
        const orderIdLines = doc.splitTextToSize(orderIdDisplay, qrCodeSize);
        doc.text(orderIdLines, qrSectionX + qrCodeSize / 2, qrY + qrCodeSize + 10, { align: 'center' });
        
        // Thank you message at bottom center with orange color
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(217, 119, 6); // Orange-700
        doc.setFontSize(10);
        const thankYouY = pageHeight - 8;
        doc.text("Thank you for choosing Shirley's Trucking!", pageWidth / 2, thankYouY, { align: 'center' });
      } catch (qrError) {
        console.error('Error generating QR code:', qrError);
        // Fallback thank you message
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(217, 119, 6);
        doc.setFontSize(10);
        doc.text("Thank you for choosing Shirley's Trucking!", pageWidth / 2, pageHeight - 8, { align: 'center' });
      }

      // Open print dialog
      try {
        const pdfBlob = doc.output('blob');
        const pdfUrl = URL.createObjectURL(pdfBlob);
        const printWindow = window.open(pdfUrl, '_blank');
        
        if (printWindow) {
          printWindow.onload = () => {
            setTimeout(() => {
              printWindow.print();
            }, 500);
          };
        } else {
          doc.save(`receipt-${order.id}.pdf`);
          alert('Receipt ready! Please print the downloaded PDF.');
        }
        console.log('Receipt sent to printer');
      } catch (printError) {
        console.error('Error printing receipt:', printError);
        doc.save(`receipt-${order.id}.pdf`);
        alert('Receipt generated! Please print the downloaded PDF.');
      }
    } catch (error) {
      console.error('Error generating receipt:', error);
      alert('Error generating receipt. Please try again.');
    }
  };

  const handleDeleteOrder = async (orderId, customerName) => {
    if (window.confirm(`Are you sure you want to delete the order for ${customerName}? This action cannot be undone.`)) {
      try {
        await deleteOrder(orderId);
        triggerUpdate();
        alert('Order deleted successfully!');
      } catch (error) {
        console.error('Error deleting order:', error);
        alert('Failed to delete order. Please try again.');
      }
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    console.log('Form submission started');

    try {
      setSubmitError(null);
      setSuccessMessage(null);
      const validationErrors = validateForm();
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        console.log('Validation errors:', validationErrors);
        return;
      }

      // Store both the full URL and order ID in qrCode for compatibility
      const orderToAdd = { 
        ...currentOrder, 
        qrCode: qrUrl, // Full URL for customer scanning
        qrCodeId: currentOrder.id // Order ID for helper scanning
      };
      if (currentOrder.productName === 'Other' && currentOrder.productNameOther) {
        orderToAdd.productName = currentOrder.productNameOther;
      }

      console.log('Adding order to Zustand store:', orderToAdd);

      // Use Zustand store's createOrder action (this already triggers lastUpdate)
      const createdOrderWithId = await createOrder(orderToAdd);
      
      // Use the order returned from createOrder (which has the proper ID)
      const finalOrder = createdOrderWithId || orderToAdd;

      // Additional trigger to ensure all dashboards update immediately
      setTimeout(() => {
        triggerUpdate();
        console.log('Order created and update triggered. Store should now have the new order.');
      }, 100);

      // Save customer name to saved customers
      saveCustomer(finalOrder.customerName);

      // Show receipt preview instead of auto-printing
      setCreatedOrder(finalOrder);
      setShowForm(false);

      // Reset form for next order
      setCurrentOrder({
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        productName: 'Papaya',
        quantity: '',
        deliveryNotes: '',
        time: getCurrentTime(),
        date: new Date().toISOString().split('T')[0],
        driverName: '',
        truckPlateNumber: '',
        helperName: '',
        assignedDriverUsername: '',
        assignedHelperUsername: '',
        id: null
      });
      setErrors({});

      console.log('Order created successfully');
    } catch (error) {
      console.error('Error during form submission:', error);
      setSubmitError('An error occurred while creating the order. Please try again.');
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setQrUrl('');
  };

  const handlePrintReceipt = () => {
    if (createdOrder) {
      try {
        printReceipt(createdOrder);
        // Navigate back to dashboard after printing
        if (onOrderCreated) {
          onOrderCreated();
        }
        if (onBack) {
          onBack();
        }
      } catch (error) {
        console.error('Error printing receipt:', error);
        alert('Error printing receipt. Please try again.');
      }
    }
  };

  const handleBackToForm = () => {
    setShowForm(true);
    setCreatedOrder(null);
  };

  const renderOrdersTable = (includeDriverHelper = false, quantityUnit = 'Pieces') => (
    <section className="bg-white p-8 rounded-lg shadow-xl border border-amber-200">
      <h2 className="text-3xl font-extrabold text-amber-900 mb-6 tracking-wide">
        Orders List
      </h2>
      <div className="overflow-auto rounded-lg border border-amber-300 shadow-inner">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gradient-to-r from-amber-600 to-orange-600 text-white">
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Customer Name
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Phone
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Address
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Product Name
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Quantity ({quantityUnit})
              </th>
              {includeDriverHelper && (
                <>
                  <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                    Driver
                  </th>
                  <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                    Helper
                  </th>
                </>
              )}
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Time
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Date
              </th>
              <th className="px-8 py-4 text-left text-sm font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-amber-200">
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={includeDriverHelper ? "10" : "8"}
                  className="text-center py-12 text-amber-600 text-lg font-semibold"
                >
                  No orders yet.
                </td>
              </tr>
            ) : (
              orders.map((order, index) => (
                <tr
                  key={order.id}
                  className={`${
                    index % 2 === 0
                      ? "bg-amber-50"
                      : "bg-white"
                  } hover:bg-amber-100 transition-colors`}
                >
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.customerName}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.customerPhone || 'N/A'}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.customerAddress || 'N/A'}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.productName}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.quantity}
                  </td>
                  {includeDriverHelper && (
                    <>
                      <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                        {order.driverName || 'N/A'}
                      </td>
                      <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                        {order.helperName || 'N/A'}
                      </td>
                    </>
                  )}
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.time}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    {order.date}
                  </td>
                  <td className="px-8 py-5 whitespace-nowrap text-sm text-amber-900">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteOrder(order.id, order.customerName);
                      }}
                      className="bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg transition-colors flex items-center space-x-1"
                      title="Delete Order"
                    >
                      <Trash2 size={16} />
                      <span>Delete</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end mt-8">
        <button
          onClick={handleAddClick}
          className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white px-8 py-4 rounded-lg transition-all duration-300 font-bold shadow-lg hover:shadow-2xl"
        >
          Create Order
        </button>
      </div>
    </section>
  );

  const renderReceiptView = () => {
    if (!createdOrder) {
      return (
        <section className="bg-white p-8 rounded-lg shadow-xl border border-amber-200 text-amber-900 max-w-2xl mx-auto">
          <div className="text-center text-amber-700">
            <p>Loading receipt...</p>
          </div>
        </section>
      );
    }

    const { contactInfo } = useStore.getState();

    return (
      <section className="bg-white p-8 rounded-lg shadow-xl border-2 border-amber-300 max-w-5xl mx-auto">
        <div className="text-center mb-6">
          <h2 className="text-3xl font-extrabold mb-2 tracking-wide text-amber-900">
            Order Created Successfully!
          </h2>
          <p className="text-amber-700">Review your receipt below (A5 Landscape Format)</p>
        </div>

        {/* Receipt Preview - Professional Landscape Design */}
        <div className="bg-white border-2 border-amber-400 rounded-lg shadow-2xl p-6 mb-6" style={{ fontFamily: 'Arial, sans-serif', maxWidth: '100%', width: '100%' }}>
          {/* Header with Logo and Company Info - Landscape Layout */}
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white p-3 mb-4 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <img 
                  src={deltrackLogo} 
                  alt="DelTrack Logo" 
                  className="w-12 h-12 object-contain"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextElementSibling.style.display = 'flex';
                  }}
                />
                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center" style={{ display: 'none' }}>
                  <span className="text-lg font-bold text-amber-600">S</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold">SHIRLEY'S TRUCKING</h3>
                  <p className="text-xs opacity-90">Professional Delivery Services</p>
                </div>
              </div>
              {contactInfo && (
                <div className="text-xs text-right opacity-90">
                  {contactInfo.phone && <div>Phone: {contactInfo.phone}</div>}
                  {contactInfo.email && <div>Email: {contactInfo.email}</div>}
                  {contactInfo.address && <div className="max-w-xs">{contactInfo.address}</div>}
                </div>
              )}
            </div>
          </div>

          {/* Receipt Details - Horizontal Layout */}
          <div className="flex gap-6 mb-3 text-xs">
            <div>
              <span className="text-gray-600 font-semibold">Receipt #: </span>
              <span className="text-amber-900 font-bold">{createdOrder.id}</span>
            </div>
            <div>
              <span className="text-gray-600 font-semibold">Date: </span>
              <span className="text-amber-900 font-bold">{createdOrder.date}</span>
            </div>
            <div>
              <span className="text-gray-600 font-semibold">Time: </span>
              <span className="text-amber-900 font-bold">{createdOrder.time}</span>
            </div>
          </div>

          {/* Main Content Area - Side by Side Layout */}
          <div className="flex gap-4 mb-3">
            {/* Left Side - Addresses and Items */}
            <div className="flex-1">
              {/* Billing & Shipping Address - Side by Side */}
              <div className="grid grid-cols-2 gap-3 mb-3 pb-3 border-b border-amber-200">
                <div>
                  <div className="text-xs font-semibold text-amber-800 mb-1">VALENCIA GROWER:</div>
                  <div className="text-xs text-gray-800">
                    <div className="font-semibold">Valencia Grower</div>
                    {contactInfo?.phone && <div>{contactInfo.phone}</div>}
                    {contactInfo?.address && <div className="mt-0.5">{contactInfo.address}</div>}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-amber-800 mb-1">SHIP TO:</div>
                  <div className="text-xs text-gray-800">
                    <div className="font-semibold">{createdOrder.customerName}</div>
                    <div>{createdOrder.customerPhone}</div>
                    <div className="mt-0.5">{createdOrder.customerAddress}</div>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="mb-2">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-amber-100 border-b-2 border-amber-300">
                      <th className="text-left py-1 px-2 font-semibold text-amber-900">QTY</th>
                      <th className="text-left py-1 px-2 font-semibold text-amber-900">ProductName</th>
                      <th className="text-left py-1 px-2 font-semibold text-amber-900">Driver name</th>
                      <th className="text-left py-1 px-2 font-semibold text-amber-900">Helper name</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-amber-200">
                      <td className="py-1.5 px-2 text-gray-800">{createdOrder.quantity} pcs</td>
                      <td className="py-1.5 px-2 text-gray-800 font-medium">{createdOrder.productName}</td>
                      <td className="py-1.5 px-2 text-gray-800">
                        <div>{createdOrder.driverName || '-'}</div>
                        {createdOrder.truckPlateNumber && (
                          <div className="text-xs text-gray-600 mt-1">Plate: {createdOrder.truckPlateNumber}</div>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-gray-800">{createdOrder.helperName || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              
              {createdOrder.deliveryNotes && (
                <div className="mb-2 pb-2 border-b border-amber-200 text-xs">
                  <div className="text-gray-600 mb-0.5 font-semibold">Notes:</div>
                  <div className="text-gray-800">{createdOrder.deliveryNotes}</div>
                </div>
              )}
            </div>

            {/* Right Side - QR Code */}
            <div className="flex flex-col items-center justify-center border-l border-amber-200 pl-4">
              <div className="bg-white p-2 border border-amber-300 rounded flex flex-col items-center justify-center">
                <QRCodeCanvas value={createdOrder.qrCode || createdOrder.id} size={120} className="mx-auto" />
                <div className="text-xs text-center mt-1 text-gray-600">Scan for delivery</div>
                <div className="text-xs text-center mt-1 text-amber-700 font-semibold">Order ID:</div>
                <div className="text-xs text-center text-amber-900 font-bold">{createdOrder.id}</div>
              </div>
            </div>
          </div>

          {/* Footer - Thank You Message */}
          <div className="text-center pt-2 border-t border-amber-200">
            <div className="text-xs text-amber-700 font-semibold">
              Thank you for choosing Shirley's Trucking!
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4">
          <button
            onClick={() => {
              setCreatedOrder(null);
              setShowForm(true);
            }}
            className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-3 rounded-lg transition-colors font-semibold shadow-md hover:shadow-lg"
          >
            Create Another Order
          </button>
          <button
            onClick={handlePrintReceipt}
            className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white px-8 py-3 rounded-lg transition-all duration-300 font-semibold shadow-lg hover:shadow-2xl flex items-center space-x-2"
          >
            <FileText size={20} />
            <span>Print Receipt</span>
          </button>
        </div>
      </section>
    );
  };

  const renderOrderForm = (includeDriverHelper = false, quantityUnit = 'Pieces') => (
    <section className="bg-white p-8 rounded-lg shadow-xl border border-amber-200 text-amber-900 max-w-2xl mx-auto">
      <h2 className="text-3xl font-extrabold mb-6 tracking-wide">
        Create Order
      </h2>
      <form onSubmit={handleFormSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="relative">
            <label className="block text-amber-800 mb-2 font-medium flex items-center">
              <User size={16} className="mr-2" />
              Customer Name
            </label>
            <div className="relative">
              <input
                ref={customerInputRef}
                type="text"
                name="customerName"
                value={currentOrder.customerName}
                onChange={handleInputChange}
                onFocus={handleCustomerNameFocus}
                onBlur={handleCustomerNameBlur}
                placeholder="Enter customer name"
                className={`w-full px-4 py-3 pr-10 rounded-lg border ${errors.customerName ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
                required
              />
              {savedCustomers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-amber-600 hover:text-amber-800 p-1"
                >
                  <ChevronDown size={20} className={showCustomerDropdown ? 'transform rotate-180' : ''} />
                </button>
              )}
            </div>
            {showCustomerDropdown && savedCustomers.length > 0 && (
              <div
                ref={customerDropdownRef}
                className="absolute z-50 w-full mt-1 bg-white border border-amber-300 rounded-lg shadow-lg max-h-60 overflow-y-auto"
              >
                {savedCustomers
                  .filter(customer =>
                    currentOrder.customerName === '' ||
                    customer.toLowerCase().includes(currentOrder.customerName.toLowerCase())
                  )
                  .map((customer, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between px-4 py-2 hover:bg-amber-50 cursor-pointer border-b border-amber-100 last:border-b-0"
                      onMouseDown={(e) => {
                        e.preventDefault(); // Prevent input blur
                        selectCustomer(customer, e);
                      }}
                    >
                      <span className="text-amber-900 flex-1">{customer}</span>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          deleteCustomer(customer, e);
                        }}
                        className="ml-2 p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                        title="Delete customer"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                {savedCustomers.filter(customer =>
                  currentOrder.customerName === '' ||
                  customer.toLowerCase().includes(currentOrder.customerName.toLowerCase())
                ).length === 0 && (
                  <div className="px-4 py-2 text-gray-500 text-sm">
                    No matching customers
                  </div>
                )}
              </div>
            )}
            {errors.customerName && <p className="text-red-600 text-sm mt-1">{errors.customerName}</p>}
          </div>
          <div>
            <label className="block text-amber-800 mb-2 font-medium flex items-center">
              <Phone size={16} className="mr-2" />
              Phone Number
            </label>
            <input
              type="tel"
              name="customerPhone"
              value={currentOrder.customerPhone}
              onChange={handleInputChange}
              placeholder="Enter phone number"
              className={`w-full px-4 py-3 rounded-lg border ${errors.customerPhone ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
              required
            />
            {errors.customerPhone && <p className="text-red-600 text-sm mt-1">{errors.customerPhone}</p>}
          </div>
        </div>
        <div>
          <label className="block text-amber-800 mb-2 font-medium flex items-center">
            <MapPin size={16} className="mr-2" />
            Delivery Address
          </label>
          <input
            type="text"
            name="customerAddress"
            value={currentOrder.customerAddress}
            onChange={handleInputChange}
            placeholder="Enter delivery address"
            className={`w-full px-4 py-3 rounded-lg border ${errors.customerAddress ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
            required
          />
          {errors.customerAddress && <p className="text-red-600 text-sm mt-1">{errors.customerAddress}</p>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-amber-800 mb-2 font-medium flex items-center justify-between">
              <span>Product</span>
              <button
                type="button"
                onClick={handleAddProductClick}
                className="text-amber-600 hover:text-amber-800 transition-colors p-1 rounded hover:bg-amber-100"
                title="Add new product"
              >
                <Edit size={18} />
              </button>
            </label>
            <select
              name="productName"
              value={currentOrder.productName}
              onChange={handleInputChange}
              className={`w-full px-4 py-3 rounded-lg border ${errors.productName ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
              required
            >
              <option value="Papaya">Papaya</option>
              <option value="Pineapple">Pineapple</option>
              {savedProducts.map((product, index) => (
                <option key={index} value={product}>{product}</option>
              ))}
              <option value="Other">Other</option>
            </select>
            {errors.productName && <p className="text-red-600 text-sm mt-1">{errors.productName}</p>}
          </div>
          <div>
            <label className="block text-amber-800 mb-2 font-medium">Quantity ({quantityUnit})</label>
            <input
              type="number"
              step="1"
              min="1"
              name="quantity"
              value={currentOrder.quantity}
              onChange={handleInputChange}
              placeholder={`Enter quantity in ${quantityUnit.toLowerCase()}`}
              className={`w-full px-4 py-3 rounded-lg border ${errors.quantity ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
              required
            />
            {errors.quantity && <p className="text-red-600 text-sm mt-1">{errors.quantity}</p>}
          </div>
        </div>
        {currentOrder.productName === "Other" && (
          <div>
            <label className="block text-amber-800 mb-2 font-medium">Specify Product</label>
            <input
              type="text"
              name="productNameOther"
              value={currentOrder.productNameOther || ""}
              onChange={handleInputChange}
              placeholder="Enter product name"
              className="w-full px-4 py-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
              required
            />
          </div>
        )}
        {includeDriverHelper && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-amber-800 mb-2 font-medium">Driver Name</label>
              <input
                type="text"
                name="driverName"
                value={currentOrder.driverName}
                onChange={handleInputChange}
                placeholder="Enter driver name"
                className={`w-full px-4 py-3 rounded-lg border ${errors.driverName ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
                required
              />
              {errors.driverName && <p className="text-red-600 text-sm mt-1">{errors.driverName}</p>}
              {currentOrder.driverName && (() => {
                // Find driver by matching name
                const matchedDriver = users.find(u => 
                  u.role?.toLowerCase() === 'driver' && 
                  u.fullName?.toLowerCase().trim() === currentOrder.driverName.toLowerCase().trim()
                );
                if (matchedDriver) {
                  const status = getDriverHelperStatus(matchedDriver);
                  const statusInfo = getStatusInfo(status);
                  return (
                    <div className={`mt-2 px-3 py-2 rounded-lg border ${statusInfo.borderColor} ${statusInfo.bgColor}`}>
                      <div className="flex items-center space-x-2">
                        <span className={`text-sm font-semibold ${statusInfo.color}`}>
                          Status: {statusInfo.text}
                        </span>
                      </div>
                      {status === 'on-delivery' && (
                        <p className="text-xs text-orange-700 mt-1">
                          ⚠️ This driver has pending delivery orders
                        </p>
                      )}
                      {status === 'unavailable' && (
                        <p className="text-xs text-red-700 mt-1">
                          ⚠️ This driver is marked as unavailable
                        </p>
                      )}
                    </div>
                  );
                } else if (currentOrder.driverName.trim()) {
                  // Driver name entered but not found in system
                  return (
                    <div className="mt-2 px-3 py-2 rounded-lg border border-gray-300 bg-gray-100">
                      <span className="text-sm font-semibold text-gray-600">
                        Status: Unknown (Driver not found in system)
                      </span>
                    </div>
                  );
                }
                return null;
              })()}
              <p className="text-xs text-amber-600 mt-1">
                📝 Driver name will appear on the receipt
              </p>
              
              {/* Truck Plate Number Field */}
              <label className="block text-amber-800 mb-2 font-medium mt-4">Truck Plate Number</label>
              <input
                type="text"
                name="truckPlateNumber"
                value={currentOrder.truckPlateNumber}
                onChange={handleInputChange}
                placeholder="Enter truck plate number"
                className={`w-full px-4 py-3 rounded-lg border ${errors.truckPlateNumber ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
              />
              {errors.truckPlateNumber && <p className="text-red-600 text-sm mt-1">{errors.truckPlateNumber}</p>}
              <p className="text-xs text-amber-600 mt-1">
                📝 Truck plate number will appear on the receipt
              </p>
            </div>
            <div>
              <label className="block text-amber-800 mb-2 font-medium">Helper Name</label>
              <input
                type="text"
                name="helperName"
                value={currentOrder.helperName}
                onChange={handleInputChange}
                placeholder="Enter helper name"
                className={`w-full px-4 py-3 rounded-lg border ${errors.helperName ? 'border-red-500' : 'border-amber-300'} bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all`}
                required
              />
              {errors.helperName && <p className="text-red-600 text-sm mt-1">{errors.helperName}</p>}
              {currentOrder.helperName && (() => {
                // Find helper by matching name
                const matchedHelper = users.find(u => 
                  u.role?.toLowerCase() === 'helper' && 
                  u.fullName?.toLowerCase().trim() === currentOrder.helperName.toLowerCase().trim()
                );
                if (matchedHelper) {
                  const status = getDriverHelperStatus(matchedHelper);
                  const statusInfo = getStatusInfo(status);
                  return (
                    <div className={`mt-2 px-3 py-2 rounded-lg border ${statusInfo.borderColor} ${statusInfo.bgColor}`}>
                      <div className="flex items-center space-x-2">
                        <span className={`text-sm font-semibold ${statusInfo.color}`}>
                          Status: {statusInfo.text}
                        </span>
                      </div>
                      {status === 'on-delivery' && (
                        <p className="text-xs text-orange-700 mt-1">
                          ⚠️ This helper has pending delivery orders
                        </p>
                      )}
                      {status === 'unavailable' && (
                        <p className="text-xs text-red-700 mt-1">
                          ⚠️ This helper is marked as unavailable
                        </p>
                      )}
                    </div>
                  );
                } else if (currentOrder.helperName.trim()) {
                  // Helper name entered but not found in system
                  return (
                    <div className="mt-2 px-3 py-2 rounded-lg border border-gray-300 bg-gray-100">
                      <span className="text-sm font-semibold text-gray-600">
                        Status: Unknown (Helper not found in system)
                      </span>
                    </div>
                  );
                }
                return null;
              })()}
              <p className="text-xs text-amber-600 mt-1">
                📝 Helper name will appear on the receipt
              </p>
            </div>
          </div>
        )}
        <div>
          <label className="block text-amber-800 mb-2 font-medium flex items-center">
            <NotesIcon size={16} className="mr-2" />
            Delivery Notes (Optional)
          </label>
          <textarea
            name="deliveryNotes"
            value={currentOrder.deliveryNotes}
            onChange={handleInputChange}
            placeholder="Any special delivery instructions..."
            rows="3"
            className="w-full px-4 py-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all resize-none"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-amber-800 mb-2 font-medium">Time</label>
            <input
              type="time"
              name="time"
              value={currentOrder.time}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 bg-gray-100 text-gray-600 cursor-not-allowed"
              readOnly
            />
          </div>
          <div>
            <label className="block text-amber-800 mb-2 font-medium">Date</label>
            <input
              type="date"
              name="date"
              value={currentOrder.date}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 bg-gray-100 text-gray-600 cursor-not-allowed"
              readOnly
            />
          </div>
        </div>
        <div className="flex justify-center my-6">
          <div className="bg-white p-4 rounded-lg border-2 border-amber-300">
            {qrUrl ? (
              <QRCodeCanvas
                value={qrUrl}
                size={140}
                bgColor="#fff"
                fgColor="#000"
              />
            ) : (
              <div className="w-[140px] h-[140px] flex items-center justify-center text-gray-500">
                QR Code Loading...
              </div>
            )}
          </div>
        </div>
        {submitError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-600 text-sm">{submitError}</p>
          </div>
        )}
        {successMessage && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4 flex items-center space-x-2">
            <CheckCircle size={20} className="text-green-600" />
            <p className="text-green-600 text-sm font-medium">{successMessage}</p>
          </div>
        )}
        <div className="flex justify-between space-x-6">
          <button
            type="button"
            onClick={handleCancel}
            className="bg-gray-500 hover:bg-gray-600 text-white px-8 py-3 rounded-lg transition-colors font-semibold shadow-md hover:shadow-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white px-8 py-3 rounded-lg transition-all duration-300 font-semibold shadow-lg hover:shadow-2xl"
          >
            Create Order
          </button>
        </div>
      </form>

      {/* Add Product Modal */}
      {showAddProductModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4 border-2 border-amber-300">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-2xl font-extrabold text-amber-900">Add New Product</h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddProductModal(false);
                  setNewProductName('');
                }}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleAddProductSubmit} className="space-y-4">
              <div>
                <label className="block text-amber-800 mb-2 font-medium">Product Name</label>
                <input
                  type="text"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="Enter product name"
                  className="w-full px-4 py-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
                  autoFocus
                  required
                />
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddProductModal(false);
                    setNewProductName('');
                  }}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white px-6 py-2 rounded-lg transition-all duration-300 font-semibold shadow-lg hover:shadow-xl"
                >
                  Add Product
                </button>
              </div>
            </form>
            {savedProducts.length > 0 && (
              <div className="mt-6 pt-4 border-t border-amber-200">
                <h4 className="text-amber-800 font-semibold mb-2">Saved Products:</h4>
                <div className="flex flex-wrap gap-2">
                  {savedProducts.map((product, index) => (
                    <div
                      key={index}
                      className="flex items-center space-x-2 bg-amber-100 px-3 py-1 rounded-lg"
                    >
                      <span className="text-amber-900 text-sm">{product}</span>
                      <button
                        type="button"
                        onClick={() => deleteProduct(product)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                        title="Delete product"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );

  const renderOrderSummary = () => (
    <section className="bg-white p-8 rounded-lg shadow-xl border border-amber-200 mt-8">
      <h3 className="text-2xl font-extrabold text-amber-900 mb-6 tracking-wide">
        Order Summary
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-amber-100 to-orange-100 p-6 rounded-lg text-center shadow-inner border border-amber-200">
          <div className="text-4xl font-extrabold text-amber-800">
            {orders.length}
          </div>
          <div className="text-amber-700 text-lg">
            Total Orders
          </div>
        </div>
        <div className="bg-gradient-to-br from-amber-100 to-orange-100 p-6 rounded-lg text-center shadow-inner border border-amber-200">
          <div className="text-4xl font-extrabold text-amber-800">
            {
              orders.filter((o) => o.productName === "Papaya")
                .length
            }
          </div>
          <div className="text-amber-700 text-lg">
            Papaya Orders
          </div>
        </div>
        <div className="bg-gradient-to-br from-amber-100 to-orange-100 p-6 rounded-lg text-center shadow-inner border border-amber-200">
          <div className="text-4xl font-extrabold text-amber-800">
            {
              orders.filter((o) => o.productName === "Pineapple")
                .length
            }
          </div>
          <div className="text-amber-700 text-lg">
            Pineapple Orders
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div className="space-y-8">
      {!showForm && !createdOrder ? (
        <>
          {renderOrdersTable(false, 'Pieces')}
          {renderOrderSummary()}
        </>
      ) : createdOrder ? (
        renderReceiptView()
      ) : (
        renderOrderForm(true, 'Pieces')
      )}
    </div>
  );
};

export default CreateOrders;
