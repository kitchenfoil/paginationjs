/*
 * pagination.js 3.0.0
 * A jQuery plugin to provide simple yet fully customizable pagination.
 * Forked from https://github.com/superRaytin/paginationjs
 * Custom version: https://github.com/kitchenfoil/paginationjs
 *
 * Homepage: http://pagination.js.org
 *
 * Copyright 2014-2100, superRaytin
 * Modified 2026, kitchenfoil
 * Released under the MIT license.
 */

/*
 * Fork changes:
 * - Adds locatorOptions, allowing extra response data to be passed as the third
 *   callback argument: callback(data, pagination, locatorOptions).
 * - Supports pageSize === -1 as a project convention for "show all" when using
 *   local array data.
 */
(function(global, $) {

  if (typeof $ === 'undefined') {
    throwError('Pagination requires jQuery.');
  }

  const pluginName = 'pagination';

  const pluginHookMethod = 'addHook';

  const eventPrefix = '__pagination-';

  const Check = {
    isObject(obj) {
      return Object.prototype.toString.call(obj) === '[object Object]';
    },
    isArray(arr) {
      return Array.isArray(arr);
    },
    isString(str) {
      return typeof str === 'string';
    },
    isFunction(fn) {
      return typeof fn === 'function';
    },
    isNumeric(num) {
      return !Number.isNaN(parseFloat(num)) && Number.isFinite(Number(num));
    },
    isDefined(defined) {
      return typeof defined !== 'undefined';
    }
  };

  if ($.fn.pagination) {
    throwError('plugin conflicted, the name "pagination" has been taken by another jQuery plugin.');
  }

  $.fn[pluginName] = function(options) {

    if (!Check.isDefined(options)) {
      return this;
    }

    const container = $(this);

    const attributes = $.extend({}, $.fn[pluginName].defaults, options);

    const pagination = {

      initialize() {

        const self = this;

        // Cache data for current instance
        if (!container.data('pagination')) {
          container.data('pagination', {});
        }

        if (self.callHook('beforeInit') === false) return;

        // Pagination has been initialized, destroy it
        if (container.data('pagination').initialized) {
          $('.paginationjs', container).remove();
        }

        // Whether to disable Pagination at the initialization
        self.disabled = !!attributes.disabled;

        // Model will be passed to the callback function
        const model = self.model = {
          pageRange: attributes.pageRange,
          pageSize: attributes.pageSize
        };

        // Parse dataSource to find available paging data
        self.parseDataSource(attributes.dataSource, (dataSource) => {

          // Asynchronous mode
          self.isAsync = Check.isString(dataSource);
          if (Check.isArray(dataSource)) {
            model.totalNumber = attributes.totalNumber = dataSource.length;
          }

          // Asynchronous mode and a 'totalNumberLocator' has been specified
          self.isDynamicTotalNumber = self.isAsync && attributes.totalNumberLocator;

          const el = self.render(true);

          // Add extra className to the pagination element
          if (attributes.className) {
            el.addClass(attributes.className);
          }

          model.el = el;

          // Append / prepend pagination element to the container
          container[attributes.position === 'bottom' ? 'append' : 'prepend'](el);

          // Bind events
          self.observer();

          // Mark pagination has been initialized
          container.data('pagination').initialized = true;

          // Call hook after initialization
          self.callHook('afterInit', el);
        });
      },

      render(isBoot) {
        const self = this;
        const model = self.model;
        const el = model.el || $('<div class="paginationjs"></div>');
        const isForced = isBoot !== true;

        self.callHook('beforeRender', isForced);

        const currentPage = Number(model.pageNumber) || Number(attributes.pageNumber);
        const pageRange = Number(attributes.pageRange) || 0;
        const totalPage = self.getTotalPage();

        let rangeStart = currentPage - pageRange;
        let rangeEnd = currentPage + pageRange;

        if (rangeEnd > totalPage) {
          rangeEnd = totalPage;
          rangeStart = totalPage - pageRange * 2;
          rangeStart = rangeStart < 1 ? 1 : rangeStart;
        }

        if (rangeStart <= 1) {
          rangeStart = 1;
          rangeEnd = Math.min(pageRange * 2 + 1, totalPage);
        }

        el.html(self.generateHTML({
          currentPage: currentPage,
          pageRange: pageRange,
          rangeStart: rangeStart,
          rangeEnd: rangeEnd
        }));

        // Whether to hide pagination when there is only one page
        if (attributes.hideOnlyOnePage) {
          el[totalPage <= 1 ? 'hide' : 'show']();
        }

        self.callHook('afterRender', isForced);

        return el;
      },

      getPageLinkTag(index) {
        const pageLink = attributes.pageLink;
        return pageLink ? `<a href="${pageLink}">${index}</a>` : `<a>${index}</a>`;
      },

      // Generate HTML for page numbers
      generatePageNumbersHTML(args) {
        const self = this;
        const currentPage = Number(args.currentPage);
        const totalPage = self.getTotalPage();
        const getPageLinkTag = self.getPageLinkTag.bind(this);
        const rangeStart = Number(args.rangeStart);
        const rangeEnd = Number(args.rangeEnd);
        let html = '';
        let i;

        const ellipsisText = attributes.ellipsisText;
        const classPrefix = attributes.classPrefix;
        const pageClassName = attributes.pageClassName || '';
        const activeClassName = attributes.activeClassName || '';
        const disableClassName = attributes.disableClassName || '';

        // Display all page numbers if page range disabled
        if (attributes.pageRange === null) {
          for (i = 1; i <= totalPage; i++) {
            if (i === currentPage) {
              html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName} ${activeClassName}" data-num="${i}"><a>${i}</a></li>`;
            } else {
              html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName}" data-num="${i}">${getPageLinkTag(i)}</li>`;
            }
          }
          return html;
        }

        if (rangeStart <= 3) {
          for (i = 1; i < rangeStart; i++) {
            if (i === currentPage) {
              html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName} ${activeClassName}" data-num="${i}"><a>${i}</a></li>`;
            } else {
              html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName}" data-num="${i}">${getPageLinkTag(i)}</li>`;
            }
          }
        } else {
          if (!attributes.hideFirstOnEllipsisShow) {
            html += `<li class="${classPrefix}-page ${classPrefix}-first J-paginationjs-page ${pageClassName}" data-num="1">${getPageLinkTag(1)}</li>`;
          }
          html += `<li class="${classPrefix}-ellipsis ${disableClassName}"><a>${ellipsisText}</a></li>`;
        }

        for (i = rangeStart; i <= rangeEnd; i++) {
          if (i === currentPage) {
            html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName} ${activeClassName}" data-num="${i}"><a>${i}</a></li>`;
          } else {
            html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName}" data-num="${i}">${getPageLinkTag(i)}</li>`;
          }
        }

        if (rangeEnd >= totalPage - 2) {
          for (i = rangeEnd + 1; i <= totalPage; i++) {
            html += `<li class="${classPrefix}-page J-paginationjs-page ${pageClassName}" data-num="${i}">${getPageLinkTag(i)}</li>`;
          }
        } else {
          html += `<li class="${classPrefix}-ellipsis ${disableClassName}"><a>${ellipsisText}</a></li>`;

          if (!attributes.hideLastOnEllipsisShow) {
            html += `<li class="${classPrefix}-page ${classPrefix}-last J-paginationjs-page ${pageClassName}" data-num="${totalPage}">${getPageLinkTag(totalPage)}</li>`;
          }
        }

        return html;
      },

      // Generate HTML content
      generateHTML(args) {
        const self = this;
        const currentPage = Number(args.currentPage);
        const totalPage = self.getTotalPage();
        const getPageLinkTag = self.getPageLinkTag.bind(this);
        const totalNumber = self.getTotalNumber();
        const pageSize = Number(attributes.pageSize);
        const showPrevious = attributes.showPrevious;
        const showNext = attributes.showNext;
        const showPageNumbers = attributes.showPageNumbers;
        const showNavigator = attributes.showNavigator;
        const showSizeChanger = attributes.showSizeChanger;
        const sizeChangerOptions = attributes.sizeChangerOptions;
        const showGoInput = attributes.showGoInput;
        const showGoButton = attributes.showGoButton;
        const prevText = attributes.prevText;
        const nextText = attributes.nextText;
        const goButtonText = attributes.goButtonText;
        const classPrefix = attributes.classPrefix;
        const disableClassName = attributes.disableClassName || '';
        const ulClassName = attributes.ulClassName || '';
        const prevClassName = attributes.prevClassName || '';
        const nextClassName = attributes.nextClassName || '';

        let html = '';
        let sizeSelect = `<select class="J-paginationjs-size-select">`;
        const goInput = '<input type="text" class="J-paginationjs-go-pagenumber">';
        const goButton = `<input type="button" class="J-paginationjs-go-button" value="${goButtonText}">`;
        let formattedString;

        const formatSizeChanger = Check.isFunction(attributes.formatSizeChanger) ? attributes.formatSizeChanger(currentPage, totalPage, totalNumber) : attributes.formatSizeChanger;
        const formatNavigator = Check.isFunction(attributes.formatNavigator) ? attributes.formatNavigator(currentPage, totalPage, totalNumber) : attributes.formatNavigator;
        const formatGoInput = Check.isFunction(attributes.formatGoInput) ? attributes.formatGoInput(goInput, currentPage, totalPage, totalNumber) : attributes.formatGoInput;
        const formatGoButton = Check.isFunction(attributes.formatGoButton) ? attributes.formatGoButton(goButton, currentPage, totalPage, totalNumber) : attributes.formatGoButton;
        const autoHidePrevious = Check.isFunction(attributes.autoHidePrevious) ? attributes.autoHidePrevious() : attributes.autoHidePrevious;
        const autoHideNext = Check.isFunction(attributes.autoHideNext) ? attributes.autoHideNext() : attributes.autoHideNext;
        const header = Check.isFunction(attributes.header) ? attributes.header(currentPage, totalPage, totalNumber) : attributes.header;
        const footer = Check.isFunction(attributes.footer) ? attributes.footer(currentPage, totalPage, totalNumber) : attributes.footer;

        // Prepend extra contents to the pagination buttons
        if (header) {
          formattedString = self.replaceVariables(header, {
            currentPage: currentPage,
            totalPage: totalPage,
            totalNumber: totalNumber
          });
          html += formattedString;
        }

        // Whether to display navigator
        if (showNavigator) {
          if (formatNavigator) {
            formattedString = self.replaceVariables(formatNavigator, {
              currentPage: currentPage,
              totalPage: totalPage,
              totalNumber: totalNumber,
              rangeStart: (currentPage - 1) * pageSize + 1,
              rangeEnd: Math.min(currentPage * pageSize, totalNumber)
            });
            html += `<div class="${classPrefix}-nav J-paginationjs-nav">${formattedString}</div>`;
          }
        }

        if (showPrevious || showPageNumbers || showNext) {
          html += '<div class="paginationjs-pages">';

          if (ulClassName) {
            html += `<ul class="${ulClassName}">`;
          } else {
            html += '<ul>';
          }

          // Whether to display Previous button
          if (showPrevious) {
            if (currentPage <= 1) {
              if (!autoHidePrevious) {
                html += `<li class="${classPrefix}-prev ${disableClassName} ${prevClassName}"><a>${prevText}</a></li>`;
              }
            } else {
              html += `<li class="${classPrefix}-prev J-paginationjs-previous ${prevClassName}" data-num="${currentPage - 1}" title="Previous page">${getPageLinkTag(prevText)}</li>`;
            }
          }

          // Whether to display page numbers
          if (showPageNumbers) {
            html += self.generatePageNumbersHTML(args);
          }

          // Whether to display Next button
          if (showNext) {
            if (currentPage >= totalPage) {
              if (!autoHideNext) {
                html += `<li class="${classPrefix}-next ${disableClassName} ${nextClassName}"><a>${nextText}</a></li>`;
              }
            } else {
              html += `<li class="${classPrefix}-next J-paginationjs-next ${nextClassName}" data-num="${currentPage + 1}" title="Next page">${getPageLinkTag(nextText)}</li>`;
            }
          }
          html += `</ul></div>`;
        }

        if (showSizeChanger) {
          if (Check.isArray(sizeChangerOptions)) {
            if (sizeChangerOptions.indexOf(pageSize) === -1) {
              sizeChangerOptions.unshift(pageSize);
              sizeChangerOptions.sort((a, b) => a - b);
            }
            for (let i = 0; i < sizeChangerOptions.length; i++) {
              sizeSelect += `<option value="${sizeChangerOptions[i]}"${(sizeChangerOptions[i] === pageSize ? ' selected' : '')}>${sizeChangerOptions[i]} / page</option>`;
            }
            sizeSelect += `</select>`;
            formattedString = sizeSelect;

            if (formatSizeChanger) {
              formattedString = self.replaceVariables(formatSizeChanger, {
                length: sizeSelect,
                total: totalNumber
              });
            }
            html += `<div class="paginationjs-size-changer">${formattedString}</div>`;
          }
        }

        // Whether to display Go input
        if (showGoInput) {
          if (formatGoInput) {
            formattedString = self.replaceVariables(formatGoInput, {
              currentPage: currentPage,
              totalPage: totalPage,
              totalNumber: totalNumber,
              input: goInput
            });
            html += `<div class="${classPrefix}-go-input">${formattedString}</div>`;
          }
        }

        // Whether to display Go button
        if (showGoButton) {
          if (formatGoButton) {
            formattedString = self.replaceVariables(formatGoButton, {
              currentPage: currentPage,
              totalPage: totalPage,
              totalNumber: totalNumber,
              button: goButton
            });
            html += `<div class="${classPrefix}-go-button">${formattedString}</div>`;
          }
        }

        // Append extra contents to the pagination buttons
        if (footer) {
          formattedString = self.replaceVariables(footer, {
            currentPage: currentPage,
            totalPage: totalPage,
            totalNumber: totalNumber
          });
          html += formattedString;
        }

        return html;
      },

      // dataSource is a request URL and a 'totalNumberLocator' function specified
      // execute it to find out 'totalNumber' from the response
      findTotalNumberFromRemoteResponse(response) {
        const self = this;
        self.model.totalNumber = attributes.totalNumberLocator(response);
      },

      // Go to the specified page
      go(num, callback) {
        const self = this;
        const model = self.model;

        if (self.disabled) return;

        const pageNumber = Number(num);

        if (!pageNumber || pageNumber < 1) return;

        const pageSize = Number(attributes.pageSize);
        const totalNumber = self.getTotalNumber();
        const totalPage = self.getTotalPage();

        if (totalNumber > 0 && pageNumber > totalPage) return;

        // Pick paging data in synchronous mode
        if (!self.isAsync) {
          render(self.getPagingData(pageNumber));
          return;
        }

        const postData = {};
        const alias = attributes.alias || {};
        const pageSizeName = alias.pageSize ? alias.pageSize : 'pageSize';
        const pageNumberName = alias.pageNumber ? alias.pageNumber : 'pageNumber';
        postData[pageSizeName] = pageSize;
        postData[pageNumberName] = pageNumber;

        const ajaxParams = Check.isFunction(attributes.ajax) ? attributes.ajax() : attributes.ajax;
        const formatAjaxParams = {
          type: 'get',
          cache: false,
          data: {},
          contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
          dataType: 'json',
          async: true
        };

        $.extend(true, formatAjaxParams, ajaxParams);
        $.extend(formatAjaxParams.data, postData);

        formatAjaxParams.url = attributes.dataSource;
        formatAjaxParams.success = function(response) {

          try {
            self.model.originalResponse = response;
            // Resolve optional response metadata separately from the paged data.
            // This is passed to callback as the third argument.
            self.model.locatorOptions = attributes.locatorOptions ? self.filterOptionsWithLocatorOptions(response) : {};

            if (self.isDynamicTotalNumber) {
              self.findTotalNumberFromRemoteResponse(response);
            } else {
              self.model.totalNumber = attributes.totalNumber;
            }

            const finalData = self.filterDataWithLocator(response);
            render(finalData);
          } catch (e) {
            if (Check.isFunction(attributes.onError)) {
              attributes.onError(e, 'ajaxSuccessHandlerError');
            } else {
              throw e;
            }
          }
        };
        formatAjaxParams.error = function(jqXHR, textStatus, errorThrown) {
          attributes.formatAjaxError && attributes.formatAjaxError(jqXHR, textStatus, errorThrown);
          self.enable();
        };

        self.disable();

        if (attributes.ajaxFunction) {
          attributes.ajaxFunction(formatAjaxParams);
        } else {
          $.ajax(formatAjaxParams);
        }

        function render(data) {
          if (self.callHook('beforePaging', pageNumber) === false) return false;

          // Pagination direction
          model.direction = !Check.isDefined(model.pageNumber) ? 0 : (pageNumber > model.pageNumber ? 1 : -1);

          model.pageNumber = pageNumber;

          self.render();

          if (self.disabled && self.isAsync) {
            // enable pagination
            self.enable();
          }

          // cache model data
          container.data('pagination').model = model;

          // format result data before callback invoked
          if (Check.isFunction(attributes.formatResult)) {
            const cloneData = $.extend(true, [], data);
            const formattedData = attributes.formatResult(cloneData);
            data = Check.isArray(formattedData) ? formattedData : cloneData;
          }

          container.data('pagination').currentPageData = data;

          self.doCallback(data, callback);

          self.callHook('afterPaging', pageNumber);

          if (pageNumber === 1) {
            self.callHook('afterIsFirstPage');
          } else if (pageNumber === self.getTotalPage()) {
            self.callHook('afterIsLastPage');
          }
        }
      },

      doCallback(data, customCallback) {
        const self = this;
        const model = self.model;
        const locatorOptions = model.locatorOptions || {};

        if (Check.isFunction(customCallback)) {
          customCallback(data, model, locatorOptions);
        } else if (Check.isFunction(attributes.callback)) {
          attributes.callback(data, model, locatorOptions);
        }
      },

      destroy() {
        if (this.callHook('beforeDestroy') === false) return;

        this.model.el.remove();
        container.off();

        // Remove style element
        $('#paginationjs-style').remove();

        this.callHook('afterDestroy');
      },

      previous(callback) {
        this.go(this.model.pageNumber - 1, callback);
      },

      next(callback) {
        this.go(this.model.pageNumber + 1, callback);
      },

      disable() {
        const self = this;
        const source = self.isAsync ? 'async' : 'sync';

        if (self.callHook('beforeDisable', source) === false) return;

        self.disabled = true;
        self.model.disabled = true;

        self.callHook('afterDisable', source);
      },

      enable() {
        const self = this;
        const source = self.isAsync ? 'async' : 'sync';

        if (self.callHook('beforeEnable', source) === false) return;

        self.disabled = false;
        self.model.disabled = false;

        self.callHook('afterEnable', source);
      },

      refresh(callback) {
        this.go(this.model.pageNumber, callback);
      },

      show() {
        const self = this;

        if (self.model.el.is(':visible')) return;

        self.model.el.show();
      },

      hide() {
        const self = this;

        if (!self.model.el.is(':visible')) return;

        self.model.el.hide();
      },

      // Replace variables for template string
      replaceVariables(template, variables) {
        let formattedString;

        for (let key in variables) {
          const value = variables[key];
          const regexp = new RegExp(`<%=\\s*${key}\\s*%>`, 'img');

          formattedString = (formattedString || template).replace(regexp, value);
        }

        return formattedString;
      },

      getPagingData(num) {
        const pageSize = Number(attributes.pageSize);
        const dataSource = attributes.dataSource;
        const totalNumber = this.getTotalNumber();

        // Project convention: pageSize -1 returns the full local data set.
        if (pageSize === -1) {
          return dataSource.slice(0, totalNumber);
        }

        const start = pageSize * (num - 1) + 1;
        const end = Math.min(num * pageSize, totalNumber);

        return dataSource.slice(start - 1, end);
      },

      getTotalNumber() {
        const totalNumber = Number(
          Check.isDefined(this.model.totalNumber)
            ? this.model.totalNumber
            : (Check.isDefined(attributes.totalNumber) ? attributes.totalNumber : 0)
        );

        return Number.isFinite(totalNumber) ? totalNumber : 0;
      },

      getTotalPage() {
        const pageSize = Number(attributes.pageSize);

        // Project convention: pageSize -1 means "show all" as a single page.
        if (pageSize === -1) {
          return 1;
        }

        if (!Number.isFinite(pageSize) || pageSize < 1) {
          return 0;
        }

        return Math.ceil(this.getTotalNumber() / pageSize);
      },

      getLocator(locator) {
        let result;

        if (Check.isString(locator)) {
          result = locator;
        } else if (Check.isFunction(locator)) {
          result = locator();
        } else {
          throwError('"locator" is incorrect. Expect string or function type.');
        }

        return result;
      },

      // Filter data with "locator"
      filterDataWithLocator(dataSource) {
        const locator = this.getLocator(attributes.locator);
        const filteredData = this.getValueByLocator(dataSource, locator);

        // Datasource is an Object, use "locator" to locate available data
        if (Check.isObject(dataSource)) {
          if (!Check.isDefined(filteredData)) {
            throwError(`dataSource ${locator} is undefined.`);
          } else if (!Check.isArray(filteredData)) {
            throwError(`dataSource ${locator} should be an Array.`);
          }
        }

        return Check.isDefined(filteredData) ? filteredData : dataSource;
      },

      // Resolve extra option/filter metadata from the response using "locatorOptions".
      filterOptionsWithLocatorOptions(dataSource) {
        const locatorOptions = this.getLocator(attributes.locatorOptions);
        const filteredOptions = this.getValueByLocator(dataSource, locatorOptions);

        return Check.isDefined(filteredOptions) ? filteredOptions : {};
      },

      // Resolve dot-notated paths such as "data.items" from an object response.
      getValueByLocator(dataSource, locator) {

        const parts = locator.split('.');
        let value = dataSource;

        for (const part of parts) {
          if (value === undefined || value === null) {
            return undefined;
          }

          value = value[part];
        }

        return value;
      },

      parseDataSource(dataSource, callback) {
        const self = this;

        if (Check.isObject(dataSource)) {
          callback(attributes.dataSource = self.filterDataWithLocator(dataSource));
        } else if (Check.isArray(dataSource)) {
          callback(attributes.dataSource = dataSource);
        } else if (Check.isFunction(dataSource)) {
          attributes.dataSource((data) => {
            if (!Check.isArray(data)) {
              throwError('The parameter of "done" Function should be an Array.');
            }
            self.parseDataSource.call(self, data, callback);
          });
        } else if (Check.isString(dataSource)) {
          if (/^https?|file:/.test(dataSource)) {
            attributes.ajaxDataType = 'jsonp';
          }
          callback(dataSource);
        } else {
          throwError('Unexpected dataSource type');
        }
      },

      callHook(hook) {
        const paginationData = container.data('pagination') || {};
        let result;

        const args = Array.prototype.slice.apply(arguments);
        args.shift();

        if (attributes[hook] && Check.isFunction(attributes[hook])) {
          if (attributes[hook].apply(global, args) === false) {
            result = false;
          }
        }

        if (paginationData.hooks && paginationData.hooks[hook]) {
          $.each(paginationData.hooks[hook], (index, item) => {
            if (item.apply(global, args) === false) {
              result = false;
            }
          });
        }

        return result !== false;
      },

      observer() {
        const self = this;
        const el = self.model.el;

        // Go to specified page number
        container.on(`${eventPrefix}go`, (event, pageNumber, done) => {
          pageNumber = Check.isString(pageNumber) ? Number(pageNumber.trim()) : Number(pageNumber);

          if (!Number.isInteger(pageNumber) || pageNumber < 1) return;

          self.go(pageNumber, done);
        });

        // Page number button click listener
        el.on('click', '.J-paginationjs-page', (event) => {
          const current = $(event.currentTarget);
          const pageNumber = current.attr('data-num').trim();

          if (!pageNumber || current.hasClass(attributes.disableClassName) || current.hasClass(attributes.activeClassName)) return;

          if (self.callHook('beforePageOnClick', event, pageNumber) === false) return false;

          self.go(pageNumber);

          self.callHook('afterPageOnClick', event, pageNumber);

          if (!attributes.pageLink) return false;
        });

        // Previous button click listener
        el.on('click', '.J-paginationjs-previous', (event) => {
          const current = $(event.currentTarget);
          const pageNumber = current.attr('data-num').trim();

          if (!pageNumber || current.hasClass(attributes.disableClassName)) return;

          if (self.callHook('beforePreviousOnClick', event, pageNumber) === false) return false;

          self.go(pageNumber);

          self.callHook('afterPreviousOnClick', event, pageNumber);

          if (!attributes.pageLink) return false;
        });

        // Next button click listener
        el.on('click', '.J-paginationjs-next', (event) => {
          const current = $(event.currentTarget);
          const pageNumber = current.attr('data-num').trim();

          if (!pageNumber || current.hasClass(attributes.disableClassName)) return;

          if (self.callHook('beforeNextOnClick', event, pageNumber) === false) return false;

          self.go(pageNumber);

          self.callHook('afterNextOnClick', event, pageNumber);

          if (!attributes.pageLink) return false;
        });

        // Go button click listener
        el.on('click', '.J-paginationjs-go-button', (event) => {
          const pageNumber = $('.J-paginationjs-go-pagenumber', el).val();

          if (self.callHook('beforeGoButtonOnClick', event, pageNumber) === false) return false;

          container.trigger(eventPrefix + 'go', pageNumber);

          self.callHook('afterGoButtonOnClick', event, pageNumber);
        });

        // Go input enter keyup listener
        el.on('keyup', '.J-paginationjs-go-pagenumber', (event) => {
          if (event.which === 13) {
            const pageNumber = $(event.currentTarget).val();

            if (self.callHook('beforeGoInputOnEnter', event, pageNumber) === false) return false;

            container.trigger(eventPrefix + 'go', pageNumber);

            // Maintain the cursor
            $('.J-paginationjs-go-pagenumber', el).focus();

            self.callHook('afterGoInputOnEnter', event, pageNumber);
          }
        });

        // Size change
        el.on('change', '.J-paginationjs-size-select', (event) => {
          const current = $(event.currentTarget);
          const size = Number(current.val());
          let currentPage = Number(self.model.pageNumber) || Number(attributes.pageNumber);

          if (!Number.isFinite(size)) return;

          if (self.callHook('beforeSizeSelectorChange', event, size) === false) return false;

          attributes.pageSize = size;
          self.model.pageSize = size;
          self.model.totalPage = self.getTotalPage();
          if (currentPage > self.model.totalPage) {
            currentPage = self.model.totalPage;
          }
          self.go(currentPage);

          self.callHook('afterSizeSelectorChange', event, size);

          if (!attributes.pageLink) return false;
        });

        // Previous page
        container.on(`${eventPrefix}previous`, (event, done) => {
          self.previous(done);
        });

        // Next page
        container.on(`${eventPrefix}next`, (event, done) => {
          self.next(done);
        });

        // Disable
        container.on(`${eventPrefix}disable`, () => {
          self.disable();
        });

        // Enable
        container.on(`${eventPrefix}enable`, () => {
          self.enable();
        });

        // Refresh
        container.on(`${eventPrefix}refresh`, (event, done) => {
          self.refresh(done);
        });

        // Show
        container.on(`${eventPrefix}show`, () => {
          self.show();
        });

        // Hide
        container.on(`${eventPrefix}hide`, () => {
          self.hide();
        });

        // Destroy
        container.on(`${eventPrefix}destroy`, () => {
          self.destroy();
        });

        // Whether to load the default page
        const validTotalPage = Math.max(self.getTotalPage(), 1);
        let defaultPageNumber = Number(attributes.pageNumber);

        // Default pageNumber should be 1 when totalNumber is dynamic
        if (self.isDynamicTotalNumber) {
          if (attributes.resetPageNumberOnInit) defaultPageNumber = 1;
        }

        if (attributes.triggerPagingOnInit) {
          container.trigger(`${eventPrefix}go`, Math.min(defaultPageNumber, validTotalPage));
        }
      }
    };

    // Pagination has been initialized
    if (container.data('pagination') && container.data('pagination').initialized === true) {
      // Handle events
      if (Check.isNumeric(options)) {
        // eg: container.pagination(5)
        container.trigger.call(this, `${eventPrefix}go`, options, arguments[1]);
        return this;
      } else if (Check.isString(options)) {
        let args = Array.prototype.slice.apply(arguments);
        args[0] = eventPrefix + args[0];

        switch (options) {
          case 'previous':
          case 'next':
          case 'go':
          case 'disable':
          case 'enable':
          case 'refresh':
          case 'show':
          case 'hide':
          case 'destroy':
            container.trigger.apply(this, args);
            break;
          case 'getSelectedPageNum':
          case 'getCurrentPageNum':
            if (container.data('pagination').model) {
              return container.data('pagination').model.pageNumber;
            } else {
              return container.data('pagination').attributes.pageNumber;
            }
          case 'getTotalPage':
            const model = container.data('pagination').model;
            const pageSize = Number(model.pageSize);

            if (pageSize === -1) return 1;
            if (!Number.isFinite(pageSize) || pageSize < 1) return 0;

            return Math.ceil(Number(model.totalNumber || 0) / pageSize);
          case 'getSelectedPageData':
          case 'getCurrentPageData':
            return container.data('pagination').currentPageData;
          // Whether pagination has been disabled
          case 'isDisabled':
            return container.data('pagination').model.disabled === true;
          default:
            throwError(`Unknown action: ${options}`);
        }
        return this;
      } else {
        // Uninstall the old instance before initializing a new one
        uninstallPlugin(container);
      }
    } else {
      if (!Check.isObject(options)) throwError('Illegal options');
    }

    // Check parameters
    parameterChecker(attributes);

    pagination.initialize();

    return this;
  };

  // Instance defaults
  $.fn[pluginName].defaults = {

    // Data source
    // Array | String | Function | Object
    //dataSource: '',

    // String | Function
    //locator: 'data',

    // String | Function
    // Optional response path used to extract additional option/filter metadata.
    // The resolved value is passed to callback as the third argument.
    //locatorOptions: 'options',

    // Function
    //totalNumberLocator() {},

    // Total number of data items
    totalNumber: 0,

    // Default page number
    pageNumber: 1,

    // Number of data items per page
    pageSize: 10,

    // Page range (pages around current page)
    pageRange: 2,

    // Whether to display the 'Previous' button
    showPrevious: true,

    // Whether to display the 'Next' button
    showNext: true,

    // Whether to display the page buttons
    showPageNumbers: true,

    showNavigator: false,

    // Whether to display the 'Go' input
    showGoInput: false,

    // Whether to display the 'Go' button
    showGoButton: false,

    showSizeChanger: false,

    sizeChangerOptions: [10, 20, 50, 100],

    // Page link
    pageLink: '',

    // 'Previous' text
    prevText: '&lsaquo;',

    // 'Next' text
    nextText: '&rsaquo;',

    // Ellipsis text
    ellipsisText: '...',

    // 'Go' button text
    goButtonText: 'Go',

    // Additional class name(s) for the Pagination container
    //className: '',

    classPrefix: 'paginationjs',

    activeClassName: 'active',

    // class name when disabled
    disableClassName: 'disabled',

    //ulClassName: '',

    //pageClassName: '',

    //prevClassName: '',

    //nextClassName: '',

    formatNavigator: 'Total <%= totalNumber %> items',

    formatGoInput: '<%= input %>',

    formatGoButton: '<%= button %>',

    // position in the container
    position: 'bottom',

    // Auto hide previous button when current page is the first
    autoHidePrevious: false,

    // Auto hide next button when current page is the last
    autoHideNext: false,

    //header: '',

    //footer: '',

    //alias: {},

    // Whether to trigger pagination at initialization
    triggerPagingOnInit: true,

    // Whether to reset page number at initialization, it works only if dataSource is a URL and totalNumberLocator is specified
    resetPageNumberOnInit: true,

    // Whether to hide pagination when less than one page
    hideOnlyOnePage: false,

    hideFirstOnEllipsisShow: false,

    hideLastOnEllipsisShow: false,

    // Customize rendered page contents.
    // callback(data, pagination, locatorOptions)
    callback() {
    }
  };

  // Hook register
  $.fn[pluginHookMethod] = function(hook, callback) {
    if (arguments.length < 2) {
      throwError('Expect 2 arguments at least.');
    }

    if (typeof callback !== 'function') {
      throwError('callback should be a function.');
    }

    const container = $(this);
    let paginationData = container.data('pagination');

    if (!paginationData) {
      container.data('pagination', {});
      paginationData = container.data('pagination');
    }

    !paginationData.hooks && (paginationData.hooks = {});

    //paginationData.hooks[hook] = callback;
    paginationData.hooks[hook] = paginationData.hooks[hook] || [];
    paginationData.hooks[hook].push(callback);

  };

  // Static method
  $[pluginName] = function(selector, options) {
    if (arguments.length < 2) {
      throwError('Requires two parameters.');
    }

    let container;

    // 'selector' is a jQuery object
    if (!Check.isString(selector) && selector instanceof jQuery) {
      container = selector;
    } else {
      container = $(selector);
    }

    if (!container.length) return;

    container.pagination(options);

    return container;
  };

  // ============================================================
  // helpers
  // ============================================================

  // Throw error
  function throwError(content) {
    throw new Error(`Pagination: ${content}`);
  }

  // Check parameters
  function parameterChecker(args) {
    if (!args.dataSource) {
      throwError('"dataSource" is required.');
    }

    if (Check.isString(args.dataSource)) {
      if (!Check.isDefined(args.totalNumberLocator)) {
        if (!Check.isDefined(args.totalNumber)) {
          throwError('"totalNumber" is required.');
        } else if (!Check.isNumeric(args.totalNumber)) {
          throwError('"totalNumber" is incorrect. Expect numeric type');
        }
      } else {
        if (!Check.isFunction(args.totalNumberLocator)) {
          throwError('"totalNumberLocator" should be a Function.');
        }
      }
    } else if (Check.isObject(args.dataSource)) {
      if (!Check.isDefined(args.locator)) {
        throwError('"dataSource" is an Object, please specify a "locator".');
      } else if (!Check.isString(args.locator) && !Check.isFunction(args.locator)) {
        throwError(`${args.locator} is incorrect. Expect string or function type`);
      }
    }

    if (Check.isDefined(args.locatorOptions) && !Check.isString(args.locatorOptions) && !Check.isFunction(args.locatorOptions)) {
      throwError(`${args.locatorOptions} is incorrect. Expect string or function type`);
    }

    if (Check.isDefined(args.formatResult) && !Check.isFunction(args.formatResult)) {
      throwError('"formatResult" should be a Function.');
    }

    if (Check.isDefined(args.onError) && !Check.isFunction(args.onError)) {
      throwError('"onError" should be a Function.');
    }
  }

  // uninstall plugin
  function uninstallPlugin(target) {
    const events = ['go', 'previous', 'next', 'disable', 'enable', 'refresh', 'show', 'hide', 'destroy'];

    // off all events
    $.each(events, (index, value) => {
      target.off(`${eventPrefix}${value}`);
    });

    // reset pagination data
    target.data('pagination', {});

    // remove pagination element
    $('.paginationjs', target).remove();
  }

  /*! Export via AMD or CommonJS */
  if (typeof define === 'function' && define.amd) {
    define(function() {
      return $;
    });
  }

})(this, window.jQuery);
